// The flasher page: updating OpenDMR, installing it on a stock radio, the radio's backups and the way back to the stock
// firmware, one task at a time with its steps. The update is OpenDMR's tools/debug/fw_update.py in the browser; the
// backups and the bootloader writes are its tools/backup/dm32_dump.py (radio off, then switched on). The firmware and
// the two programs the radio runs for these come from the OpenDMR release folder the user chooses (radio/assets.js);
// the port and its speed are the page's (the toolbar), lent to each step.
//
// Everything it does goes to the page's log, with the time, so a session can be read back or saved and sent.

import {t} from './i18n.js';
import {icon} from './icons.js';
import {Updater, prepareImage, prepareData, isDataFile} from './radio/updater.js';
import {Bootloader, CHIP_DATA, CHIP_PROGRAM} from './radio/bootloader.js';
import {setRelease, currentRelease, ReleaseMissing} from './radio/assets.js';
import {crc32} from './codeplug/oddb.js';

const PROGRAM_SIZE = 1 << 20;          // the GD25Q80
const DATA_SIZE = 16 << 20;            // the 25Q128
const FIRMWARE_BASE = 0xC000;          // where opendmr.bin starts in the program flash
const FWDATA_BASE = 0x200000;          // where opendmr_data.bin starts in the data flash
const TASKS = ['update', 'install', 'backup'];
const TASK_TEXT = {update: 'flTaskUpdate', install: 'flTaskInstall', backup: 'flTaskBackup'};

function clock() {
    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
}

function stamp() {
    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
}

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

// deps: {el, pageHead, toast, status, progress, getLink, getRadio, linkBusy, giveBack, rerender}; linkBusy(): a
// codeplug read or write of the page's runs on the link; giveBack(): the port back to the page's link after a step
// (and what answers on it read again)
export function createFlasher(deps) {
    const {el, pageHead, toast, status, progress, getLink, getRadio, linkBusy, giveBack, rerender} = deps;
    const state = {
        busy: false,
        task: null,          // the task chosen; null: from the radio (OpenDMR answering: update, else install)
        firmware: null,      // {name, size, image, data}: the release's opendmr.bin (and opendmr_data.bin prepared,
                             // or null: a release before it), or other files chosen
        fromRelease: false,
        saved: {[CHIP_PROGRAM]: null, [CHIP_DATA]: null}, // backup file names made this session
        finished: {}, // update, install, write0 / write1 (a chip written back): what went through (green, and
                                                                 // still there to do again)
        log: [],             // {time, text, kind}
        logBox: null,
        liveText: '',
        livePercent: 0,
        liveBox: null,
    };

    /* ---- the log ---- */

    function logLine(text, kind = '') {
        const entry = {time: clock(), text, kind};
        state.log.push(entry);
        if (state.log.length > 2000) {
            state.log.splice(0, state.log.length - 2000);
        }
        if (state.logBox) {
            state.logBox.querySelector('.fl-log-empty')?.remove();
            state.logBox.append(logRow(entry));
            while (state.logBox.childElementCount > state.log.length) {
                state.logBox.firstElementChild.remove();
            }
            state.logBox.scrollTop = state.logBox.scrollHeight;
        }
    }

    function logRow(entry) {
        return el('div', {class: 'fl-log-line' + (entry.kind ? ' ' + entry.kind : '')},
            el('span', {class: 'fl-log-time'}, entry.time), ' ', entry.text);
    }

    function logText() {
        return state.log.map((e) => `${e.time}  ${e.text}`).join('\n') + '\n';
    }

    function logSave() {
        if (!state.log.length) {
            return;
        }
        download(`opendmr-log-${stamp()}.txt`, new TextEncoder().encode(
            `OpenDMR CPS — flasher log\n${new Date().toString()}\n\n${logText()}`));
    }

    async function logCopy() {
        try {
            await navigator.clipboard.writeText(logText());
            toast(t('flLogCopied'), 3000);
        } catch (e) {
            logSave(); // no clipboard (a file:// page in some browsers): the file
        }
    }

    // what went over the cable last, into the log (a failed step)
    function traceToLog(raw) {
        for (const line of raw?.trace || []) {
            logLine('  ' + line);
        }
    }

    /* ---- files ---- */

    function download(name, data) {
        const blob = new Blob([data], {type: 'application/octet-stream'});
        const url = (typeof URL.createObjectURL === 'function') ? URL.createObjectURL(blob) : dataUrl(data);
        const a = el('a', {href: url, download: name});
        document.body.append(a);
        a.click();
        setTimeout(() => {
            if (typeof URL.revokeObjectURL === 'function') {
                URL.revokeObjectURL(url);
            }
            a.remove();
        }, 1000);
    }

    // A browser without createObjectURL (an old one, or a test): the bytes as a data URL
    function dataUrl(data) {
        let text = '';
        for (let i = 0; i < data.length; i += 0x8000) {
            text += String.fromCharCode(...data.subarray(i, i + 0x8000));
        }
        return 'data:application/octet-stream;base64,' + btoa(text);
    }

    // what the radio's own screen took: its lines come back 'T'; none back means the radio did not draw them
    function screenNote(screen) {
        if (!screen) {
            return;
        }
        if (!screen.enabled) {
            logLine(t('flScreenNoCanvas'));
        } else if (screen.failed) {
            logLine(`${t('flScreenNoAck')}: ${screen.failed}`, 'bad');
        } else {
            logLine(`${t('flScreenOk')}: ${screen.sent}`);
        }
    }

    // What the page is doing, in the panel at the top (and the status bar below)
    function say(text, done = 0, total = 0) {
        state.liveText = text;
        state.livePercent = total ? Math.round((100 * done) / total) : 0;
        status(text);
        if (state.liveBox) {
            state.liveBox.text.textContent = text;
            state.liveBox.bar.style.width = state.livePercent + '%';
        }
    }

    function busyGuard(fn) {
        return async (...args) => {
            if (state.busy) {
                toast(t('flBusy'));
                return;
            }
            state.busy = true;
            progress(0, 0);
            rerender();
            try {
                await fn(...args);
            } catch (e) {
                logLine(t('error') + ': ' + (e?.message || e), 'bad');
                toast(t('error') + ': ' + (e?.message || e), 8000);
                say(t('error') + ': ' + (e?.message || e));
            } finally {
                state.busy = false;
                progress(0, 0);
            }
        };
    }

    // The page's connected port (the toolbar's "Connect": one port for the whole page), lent to a step: the link's
    // reader stopped, the port given back when the step ends (and the page drawn again with what answers then)
    function withPort(action, task = null) {
        if (state.busy || linkBusy()) {
            toast(t('flBusy'));
            return;
        }
        const link = getLink();
        if (!link?.connected) {
            logLine(t('flConnectFirst'), 'bad');
            toast(t('flConnectFirst'), 6000);
            return;
        }
        if (task) {
            state.finished[task] = false; // the last result goes as it is done again
        }
        const port = (async () => {
            await link.suspend();
            return link.port;
        })();
        Promise.resolve(action(port)).finally(async () => {
            await giveBack();
            rerender();
        });
    }

    /* ---- firmware update ---- */

    // opendmr.bin, and its opendmr_data.bin chosen with it (told apart by its magic)
    async function pickFirmware(files) {
        let firmware = null;
        let data = null;
        for (const file of Array.from(files)) {
            const bytes = new Uint8Array(await file.arrayBuffer());
            if (isDataFile(bytes)) {
                data = {name: file.name, data: prepareData(bytes)};
            } else {
                // throws when not an OpenDMR firmware with the loader
                firmware = {name: file.name, size: bytes.length, image: prepareImage(bytes)};
            }
        }
        if (!firmware) {
            throw new Error(t('flNoFirmware'));
        }
        state.firmware = {...firmware, name: data ? `${firmware.name} + ${data.name}` : firmware.name,
            data: data?.data ?? null};
    }

    const doUpdate = busyGuard(async (portPromise, force) => {
        const firmware = state.firmware;
        logLine(`—— ${t(force ? 'flInstallAll' : 'flUpdate')}: ${firmware.name} · ${kb(firmware.size)}`);
        const updater = new Updater(await portPromise);
        const started = Date.now();
        try {
            say(t('flUpdating') + ' …');
            await updater.open();
            let lastStep = -1;
            const written = await updater.writeImage(firmware.image, (done, total, changed) => {
                say(`${t('flUpdating')} ${done} / ${total} · ${t('flWrittenSectors').replace('{n}', changed)} · ` +
                    `${updater.s.baud} baud`, done, total);
                progress(done, total);
                const step = Math.floor((done * 20) / total); // a line each 5 %
                if (step !== lastStep) {
                    lastStep = step;
                    logLine(`${t('flUpdating')} ${done}/${total} (${Math.round((100 * done) / total)} %)`);
                }
            }, force, (baud) => logLine(t('idRetrySlower').replace('{baud}', baud)), firmware.data);
            const seconds = Math.round((Date.now() - started) / 1000);
            say(`${t('flUpdateDone')} (${written} × 4 KB)`, 1, 1);
            logLine(`${t('flUpdateDone')}: ${written} × 4 KB · ${updater.s.baud} baud · ${seconds} s`, 'ok');
            state.finished.update = `${t('flUpdateDone')} ${clock()} · ${written} × 4 KB`;
            screenNote(updater.screen);
            toast(t('flUpdateDone'), 6000);
        } catch (e) {
            traceToLog(updater.s);
            throw e;
        } finally {
            await updater.close().catch(() => {});
        }
    });

    /* ---- backups ---- */

    const doBackup = busyGuard(async (portPromise, chip) => {
        const name = `dm32-${chip === CHIP_DATA ? 'data' : 'program'}-${stamp()}.bin`;
        logLine(`—— ${t(chip === CHIP_DATA ? 'flBackupData' : 'flBackupProgram')}`);
        const boot = new Bootloader(await portPromise);
        const started = Date.now();
        try {
            await boot.open();
            say(t('flSwitchOffOn'));
            logLine(t('flSwitchOffOn'));
            let lastStep = -1;
            const result = await boot.dump(chip, (done, total) => {
                say(`${t('flReading')} ${done} / ${total} · ${boot.s.baud} baud`, done, total);
                progress(done, total);
                const step = Math.floor((done * 20) / total);
                if (step !== lastStep) {
                    lastStep = step;
                    logLine(`${t('flReading')} ${done}/${total} (${Math.round((100 * done) / total)} %)`);
                }
            }, null, () => say(t('flSwitchOffOn')));
            download(name, result.data);
            state.saved[chip] = name;
            const seconds = Math.round((Date.now() - started) / 1000);
            say(t('flBackupDone'), 1, 1);
            logLine(`${t('flBackupDone')}: ${name} · ${kb(result.size)} · ` +
                `JEDEC ${Array.from(result.id).map((b) => b.toString(16)).join(' ')} · ${boot.s.baud} baud · ${seconds} s`, 'ok');
            screenNote(boot.screen);
            toast(t('flBackupDone'), 5000);
        } catch (e) {
            traceToLog(boot.s);
            throw e;
        } finally {
            await boot.close().catch(() => {});
        }
    });

    /* ---- writes through the bootloader ---- */

    // Before a data flash backup goes back: its factory calibration sector must be the one this radio has (the same
    // place, the same bytes). A backup of another radio would write that radio's calibration into this one.
    async function checkSameRadio(boot, data) {
        const at = Bootloader.calibrationSector(data);
        if (at < 0) {
            throw new Error(t('flNoCalInBackup'));
        }
        const [radio] = await boot.sectorCrcs(CHIP_DATA, at, 1);
        if (radio !== crc32(data.subarray(at, at + 4096))) {
            throw new Error(t('flNotThisRadio').replace('{at}', '0x' + at.toString(16)));
        }
        logLine(`${t('flSameRadio')} (0x${at.toString(16)})`);
    }

    // jobs: [{chip, image, fwdata, name, data}], all in one bootloader session (one power cycle): the firmware ('image':
    // the program flash from 0xC000), its data ('fwdata': the data flash from 0x200000), a 1 MB program flash backup, a
    // 16 MB data flash backup
    function checkJob(job) {
        const n = job.data.length;
        if (job.fwdata) {
            return; // prepareData() checked it
        }
        if (job.image) {
            if (n === PROGRAM_SIZE) {
                throw new Error(t('flWrongFileImage'));
            }
        } else if (job.chip === CHIP_PROGRAM && n !== PROGRAM_SIZE) {
            throw new Error(`${job.name}: ${t('flWrongFileFactory')}`);
        } else if (job.chip === CHIP_DATA && n !== DATA_SIZE) {
            throw new Error(`${job.name}: ${t('flWrongFileData')}`);
        }
    }

    const doWrite = busyGuard(async (portPromise, title, jobs, task) => {
        logLine(`—— ${title}: ${jobs.map((j) => j.name).join(', ')}`);
        jobs.forEach(checkJob);
        const boot = new Bootloader(await portPromise);
        const started = Date.now();
        try {
            await boot.open();
            say(t('flSwitchOffOn'));
            logLine(t('flSwitchOffOn'));
            await boot.prepare(() => say(t('flSwitchOffOn')));
            for (const job of jobs) {
                if (job.chip === CHIP_DATA && !job.fwdata) {
                    await checkSameRadio(boot, job.data);
                }
            }
            let total = 0;
            for (const job of jobs) {
                const offset = job.image ? FIRMWARE_BASE : (job.fwdata ? FWDATA_BASE : 0);
                logLine(`${job.name} · ${kb(job.data.length)} · 0x${offset.toString(16)}`);
                let lastStep = -1;
                const written = await boot.restore(job.chip, job.data, {
                    offset,
                    onBlock: (done, total, changed) => {
                        say(`${job.name}: ${done} / ${total} · ${t('flWrittenSectors').replace('{n}', changed)} · ` +
                            `${boot.s.baud} baud`, done, total);
                        progress(done, total);
                        const step = Math.floor((done * 20) / total);
                        if (step !== lastStep) {
                            lastStep = step;
                            logLine(`${t('flWriting')} ${done}/${total} (${Math.round((100 * done) / total)} %)`);
                        }
                    },
                });
                total += written;
                logLine(`${job.name}: ${written ? t('flWrittenSectors').replace('{n}', written) : t('flAllSame')}`, 'ok');
            }
            const seconds = Math.round((Date.now() - started) / 1000);
            say(t('flWriteDone'), 1, 1);
            logLine(`${t('flWriteDone')} · ${boot.s.baud} baud · ${seconds} s`, 'ok');
            state.finished[task] = `${t('flWriteDone')} ${clock()} · ${t('flWrittenSectors').replace('{n}', total)}`;
            screenNote(boot.screen);
            toast(t('flWriteDone'), 6000);
        } catch (e) {
            traceToLog(boot.s);
            throw e;
        } finally {
            await boot.close().catch(() => {});
        }
    });

    /* ---- the release folder ---- */

    async function pickRelease(files) {
        try {
            const release = await setRelease(files);
            const data = release.files.data ? prepareData(release.files.data) : null;
            state.firmware = {name: data ? 'opendmr.bin + opendmr_data.bin' : 'opendmr.bin',
                size: release.files.firmware.length, image: prepareImage(release.files.firmware), data};
            state.fromRelease = true;
            state.finished = {};
            logLine(`${t('flRelease')}: ${release.name} · opendmr.bin ${kb(state.firmware.size)}` +
                (data ? ` · opendmr_data.bin ${kb(release.files.data.length)}` : ''), 'ok');
        } catch (e) {
            const text = (e instanceof ReleaseMissing) ? `${t('flReleaseMissing')}: ${e.message}` : e.message;
            logLine(t('error') + ': ' + text, 'bad');
            toast(t('error') + ': ' + text, 8000);
        }
        rerender();
    }

    /* ---- the page ---- */

    function view(main) {
        const filePicker = (accept, onFile, directory = false, multiple = false) => {
            const input = el('input', directory ? {type: 'file', webkitdirectory: true, hidden: true}
                : {type: 'file', accept, hidden: true, multiple});
            input.addEventListener('change', async () => {
                const files = input.files;
                if (files?.length) {
                    await onFile((directory || multiple) ? files : files[0]);
                }
                input.value = '';
            });
            main.append(input);
            return () => input.click();
        };
        const chooseFolder = filePicker('', pickRelease, true);
        const chooseFirmware = filePicker('.bin,application/octet-stream', async (files) => {
            try {
                await pickFirmware(files);
                state.fromRelease = false;
                logLine(`${t('flUseOther')}: ${state.firmware.name} · ${kb(state.firmware.size)}`);
            } catch (e) {
                logLine(t('error') + ': ' + e.message, 'bad');
                toast(t('error') + ': ' + e.message, 8000);
            }
            rerender();
        }, false, true);
        // a backup file chosen goes back to its chip at once (the program flash one: back to the stock firmware)
        const restorePicker = (chip) => filePicker('.bin,application/octet-stream', async (file) => {
            const data = new Uint8Array(await file.arrayBuffer());
            withPort((p) => doWrite(p, t('flWriteBack'), [{chip, name: file.name, data}], 'write' + chip),
                'write' + chip);
        });
        const restore = {[CHIP_PROGRAM]: restorePicker(CHIP_PROGRAM), [CHIP_DATA]: restorePicker(CHIP_DATA)};

        const release = currentRelease();
        const link = getLink();
        const radio = getRadio();
        const task = state.task ?? (radio ? 'update' : 'install');
        const busy = state.busy;

        // an item of the task (no order between them): done or not, what it is, a line under it, its button
        const stepList = (steps) => el('ul', {class: 'fl-steps'}, steps.map((s) => el('li', {class: 'fl-step' + (s.done ? ' done' : '')},
                    el('span', {class: 'fl-mark'}, s.done ? '✓' : ''),
                    el('div', {class: 'fl-step-text'},
                        el('div', {class: 'fl-step-title'}, s.title),
                        s.sub ? el('div', {class: 'muted fl-step-sub'}, s.sub) : null),
                    s.action ?? null)));
        const button = (text, iconName, onclick, opts = {}) => el('button',
            {class: opts.primary ? 'primary' : (opts.ghost ? 'ghost' : ''), disabled: busy || !!opts.disabled, onclick},
            iconName ? icon(iconName) : null, text);

        // a chip's row: its backup, and a backup file written back
        const chipRow = (chip) => {
            const written = state.finished['write' + chip];
            const saved = state.saved[chip];
            return {
                title: t(chip === CHIP_DATA ? 'flBackupData' : 'flBackupProgram'), optional: true,
                done: !!(saved || written),
                sub: written || (saved ? `${t('flSaved')}: ${saved}` : t(chip === CHIP_DATA ? 'flBackupDataSub'
                    : 'flBackupProgramSub')),
                action: el('div', {class: 'fl-actions'},
                    button(t('flBackUp'), 'download', () => withPort((p) => doBackup(p, chip)), {disabled: !release}),
                    button(t('flWriteBack'), 'upload', restore[chip], {disabled: !release})),
            };
        };

        let panel;
        if (task === 'update') {
            panel = [stepList([{
                title: t('flUpdate'), done: !!state.finished.update,
                sub: state.finished.update || (radio ? `${t('flRadioNow')}: OpenDMR ${radio.git || ''} · ${t('flUpdateSub')}`
                    : t('flNeedsOpenDmr')),
                action: button(t('flUpdate'), 'upload', () => withPort((p) => doUpdate(p, false), 'update'),
                    {primary: true, disabled: !release || !state.firmware || !radio}),
            }])];
        } else if (task === 'install') {
            panel = [stepList([{
                title: t('flInstallStock'), done: !!state.finished.install, sub: state.finished.install || t('flInstallSub'),
                // the data first: until the new firmware is there nothing reads it (the stock firmware's fonts
                // and voice prompts had that place)
                action: button(t('flInstall'), 'upload', () => withPort((p) => doWrite(p, t('flInstallStock'), [
                    ...(state.firmware.data ? [{chip: CHIP_DATA, fwdata: true, name: 'opendmr_data.bin',
                        data: state.firmware.data}] : []),
                    {chip: CHIP_PROGRAM, image: true, name: state.firmware.name.split(' + ')[0],
                        data: state.firmware.image}],
                    'install'), 'install'),
                {primary: true, disabled: !release || !state.firmware}),
            }])];
        } else {
            panel = [stepList([chipRow(CHIP_PROGRAM), chipRow(CHIP_DATA)])];
        }

        // what it is doing now (or did last), under the steps: only once there is something to say
        const live = (busy || state.liveText) ? el('div', {class: 'fl-live' + (busy ? ' on' : '')},
            el('div', {class: 'fl-live-text'}, state.liveText || t('idle')),
            el('div', {class: 'fl-live-bar'}, el('i', {style: `width:${busy ? state.livePercent : 0}%`}))) : null;
        state.liveBox = live ? {text: live.querySelector('.fl-live-text'), bar: live.querySelector('i')} : null;

        // the other things, apart from the tasks: their own panel, folded
        const advanced = el('details', {class: 'card fl-adv'},
            el('summary', {}, t('flAdvanced')),
            el('div', {class: 'id-sources'},
                button(t('flInstallAll'), 'upload', () => withPort((p) => doUpdate(p, true), 'update'),
                    {disabled: !state.firmware || !radio}),
                button(t('flUseOther'), 'open', chooseFirmware, {ghost: true})),
            el('p', {class: 'muted'}, state.firmware
                ? `${t('flFirmware')}: ${state.firmware.name} · ${kb(state.firmware.size)}` +
                  (state.fromRelease ? '' : ` (${t('flNotFromRelease')})`) : t('flNoFirmware')));

        // the log: always there under the page, its whole width
        const logPanel = el('div', {class: 'card fl-log-panel'},
            el('div', {class: 'fl-log-head'},
                el('h3', {class: 'card-title'}, t('flLogCard'),
                    state.log.length ? el('span', {class: 'fl-log-count'}, String(state.log.length)) : null),
                el('div', {class: 'id-sources'},
                    button(t('flLogCopy'), 'copy', logCopy, {ghost: true}),
                    button(t('flLogSave'), 'save', logSave, {ghost: true}),
                    button(t('flLogClear'), 'trash', () => {
                        state.log = [];
                        rerender();
                    }, {ghost: true}))),
            (state.logBox = el('div', {class: 'fl-log', role: 'log', 'aria-live': 'polite'}, state.log.length
                ? state.log.map(logRow) : el('div', {class: 'fl-log-empty'}, t('flLogEmpty')))));

        // what every task works with: the radio on the page's port, and the OpenDMR release folder
        const status = el('div', {class: 'fl-status'},
            el('div', {class: 'fl-status-row'},
                el('span', {class: 'fl-status-label'}, t('flRadioNow')),
                el('span', {class: 'fl-status-value' + (radio ? '' : ' muted')}, !link?.connected
                    ? t('flRadioNotConnected') : radio ? `OpenDMR ${radio.git || ''}` : t('flRadioNoAnswer'))),
            el('div', {class: 'fl-status-row'},
                el('span', {class: 'fl-status-label'}, t('flStepFolder')),
                el('span', {class: 'fl-status-value' + (release ? '' : ' muted')}, release
                    ? `${release.name} · opendmr.bin ${kb(release.files.firmware.length)}` : t('flStepFolderSub')),
                button(release ? t('flChange') : t('flPickRelease'), 'open', chooseFolder, {primary: !release})));

        // the steps scroll (the advanced fold opened, a small window); the log stays under them, always in sight
        main.append(pageHead(t('flasher')), el('div', {class: 'fl-scroll'},
            el('div', {class: 'card form-card fl-card'},
                status,
                el('div', {class: 'fl-tasks', role: 'tablist'}, TASKS.map((k) => el('button',
                    {class: 'fl-task' + (k === task ? ' active' : ''), role: 'tab', disabled: busy && k !== task,
                        onclick: () => {
                            state.task = k;
                            rerender();
                        }}, t(TASK_TEXT[k])))),
                el('p', {class: 'muted fl-task-intro'}, t(TASK_TEXT[task] + 'Intro')),
                ...panel,
                live),
            advanced
            ), logPanel);
        state.logBox.scrollTop = state.logBox.scrollHeight;
    }

    return {view};
}

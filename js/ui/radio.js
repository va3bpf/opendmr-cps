// The radio: connect, speed, read and write the codeplug

import {Codeplug, CustomDataDamaged} from '../codeplug/codeplug.js';
import * as L from '../codeplug/layout.js';
import * as ODDB from '../codeplug/oddb.js';
import {DTMF_DURATIONS_SIZE, EXTRA_OPTIONS, EXTRA_OPTIONS_SIZE, RadioSettings, SETTINGS, SETTINGS_SIZE}
    from '../codeplug/settings.js';
import * as SMS from '../codeplug/sms.js';
import {validateCodeplug, validationLines} from '../codeplug/validate.js';
import {localText, t} from '../i18n.js';
import {radioBaud, RadioLink, SPEED_MAX, SPEED_MIN, SPEED_SETTING_KEY} from '../radio/link.js';
import {$, dialog, el, progress, status, toast} from './dom.js';
import {settingText} from './pages/radio_settings.js';
import {fetchTles, loadTleCatalog, refreshOrbits, satAgeDays} from './pages/satellites.js';
import {app, beginTransfer, endTransfer, lastStored, markKept, noteStored, online, render, setConnected, settingsPart,
    showRadio, snapshot} from './state.js';

/* ---- the radio ---- */

export async function connect() {
    if (app.link?.connected) {
        await app.link.close();
        app.link = null;
        setConnected(false);
        return;
    }
    if (!RadioLink.supported()) {
        toast(t(window.isSecureContext ? 'noSerial' : 'serialNeedsLocal'), 8000);
        return;
    }
    app.link = new RadioLink();
    try {
        await app.link.open();
    } catch (e) {
        toast(t('error') + ': ' + e.message, 6000);
        app.link = null;
        setConnected(false);
        return;
    }
    await refreshRadio();
}

// A port connected without an answering radio is asked again every 2.5 s, so the page follows it by itself: a radio
// switched on, one back from the flasher's bootloader, one that got OpenDMR. Not while the flasher has the port.
let probing = false;
setInterval(async () => {
    if (!app.link?.connected || app.link.suspended || app.radio || probing) {
        return;
    }
    probing = true;
    try {
        const info = await app.link.radioInfo();
        if (app.link?.connected && !app.link.suspended) {
            app.radio = info;
            showRadio();
            setConnected(true);
            status(t('connected'));
        }
    } catch (e) {
        // still nothing answering
    } finally {
        probing = false;
    }
}, 2500);

// What answers on the connected port: OpenDMR (its info shown), or nothing (the port stays connected: a stock radio,
// one switched off, the flasher's bootloader steps)
export async function refreshRadio() {
    try {
        const info = await app.link.radioInfo();
        if (info.radioType !== 11) {
            toast(t('notOpenDmr'), 6000);
        }
        app.radio = info;
        showRadio();
        setConnected(true);
        status(t('connected'));
    } catch (e) {
        app.radio = null;
        showRadio();
        setConnected(true);
        status(t('portNoRadio'));
    }
}

// The cable's speed (toolbar): auto (the checkbox), the fastest the cable keeps for the long writes (DMR IDs,
// languages, receive log); or the baud rate typed in the box, used for every transfer (codeplug read and write too).
// Kept in the browser: SPEED_SETTING_KEY is 'auto' or the rate, SPEED_SETTING_KEY-fixed the rate typed last.
export function speedSelect() {
    const auto = $('chkSpeedAuto');
    const box = $('inpSpeed');
    const load = (key) => {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null; // Storage can be unavailable for a local HTML file
        }
    };
    const now = load(SPEED_SETTING_KEY) || 'auto';
    auto.checked = (now === 'auto') || (radioBaud(now) === null);
    box.value = String(radioBaud(auto.checked ? load(`${SPEED_SETTING_KEY}-fixed`) : now) ?? SPEED_MIN);
    box.min = String(SPEED_MIN);
    box.max = String(SPEED_MAX);
    let fixed = box.value; // the last good speed typed
    const apply = (save) => {
        fixed = box.value;
        box.disabled = auto.checked;
        RadioLink.speed = auto.checked ? 'auto' : Number(box.value);
        if (!save) {
            return;
        }
        try {
            localStorage.setItem(SPEED_SETTING_KEY, String(RadioLink.speed));
            localStorage.setItem(`${SPEED_SETTING_KEY}-fixed`, box.value);
        } catch (e) {
            toast(t('speedNotSaved'), 6000);
        }
    };
    auto.addEventListener('change', () => apply(true));
    box.addEventListener('change', () => {
        const baud = radioBaud(box.value);
        if (baud === null) {
            toast(t('speedBad').replaceAll('{min}', SPEED_MIN).replaceAll('{max}', SPEED_MAX), 6000);
            box.value = fixed;
            return;
        }
        box.value = String(baud); // the radio's nearest speed (84 MHz / 16 / divisor)
        apply(true);
    });
    apply(false);
    speedTitle();
}

export function speedTitle() {
    $('speedBox').title = t('speedHelp');
}

// A speed chosen by the user: the link at it for a codeplug read or write (auto: those stay at 115200)
async function fixedSpeedUp() {
    const fixed = app.link.fixedSpeed();
    if (fixed !== null && fixed !== app.link.baud) {
        await app.link.speedUp(0);
    }
}

async function readImage() {
    const img = new Uint8Array(L.IMAGE_SIZE).fill(0xFF);
    const total = L.REGIONS.reduce((n, r) => n + (r.end - r.start), 0);
    let done = 0;
    for (const r of L.REGIONS) {
        await app.link.readRegion(img, r.start, r.end, progress, done, total);
        done += r.end - r.start;
    }
    return img;
}

// What the radio has now: the sectors whose CRC ('D' 'K', firmware 0.4.0) is still that of the image last read are
// taken from it, only the others read; the whole image without that
async function radioNow() {
    if (!app.radioImage || (await app.link.sectorCrc(0)) === null) {
        return readImage();
    }
    const img = Uint8Array.from(app.radioImage);
    const sectors = L.REGIONS.flatMap((r) => Array.from({length: (r.end - r.start) / L.SECTOR},
        (_, i) => r.start + (i * L.SECTOR)));
    for (let i = 0; i < sectors.length; i++) {
        const a = sectors[i];
        if ((await app.link.sectorCrc(a)) !== ODDB.crc32(app.radioImage.subarray(a, a + L.SECTOR))) {
            await app.link.readRegion(img, a, a + L.SECTOR);
        }
        progress(i + 1, sectors.length);
    }
    return img;
}

export async function readRadio() {
    if (!online() || !beginTransfer()) {
        return;
    }
    try {
        status(t('reading'));
        await app.link.saveSettings();
        app.link.forget(); // before the speed probe, whose CRC replies count
        await fixedSpeedUp();
        const img = await readImage(); // packed: about a second, no speed change needed
        await app.link.speedDown();
        await app.link.closeScreen();
        app.radioImage = Uint8Array.from(img);
        app.codeplug = new Codeplug(img);
        app.selectedChannel = null;
        const now = snapshot(app.codeplug);
        markKept('file', now);
        markKept('radio', now);
        status(t('readDone'));
        // the radio cannot fetch orbits: tell when the ones in it are getting old
        const oldest = Math.max(-1, ...app.codeplug.satellites.map((s) => satAgeDays(s) ?? -1));
        if (oldest > 14) {
            toast(t('radioOrbitsOld').replace('{n}', oldest), 12000);
        }
        render();
    } catch (e) {
        toast(t('error') + ': ' + e.message, 6000);
        status(t('error'));
    } finally {
        progress(0, 0);
        await speedBack();
        endTransfer();
    }
}

// The radio back at 115200 after a transfer (it would keep a confirmed speed until 5 s without a request)
async function speedBack() {
    try {
        if (online()) {
            await app.link.speedDown();
        }
    } catch (e) {
        // the port went away
    }
}

// The radio's regions as they are, our ranges replaced, the sectors that differ written; then the radio restarts
export async function writeRadio() {
    if (!online() || !beginTransfer()) {
        return;
    }
    let writing = false; // sectors being written
    try {
        const report = validateCodeplug(app.codeplug); // what isn't there, frequencies the radio can't use: reviewed
        if (report.errors.length || report.warnings.length) {
            const lines = validationLines(report, t);
            const action = await dialog(t('codeplugReview'),
                el('div', {},
                    el('p', {}, t('codeplugReviewHelp')),
                    el('textarea', {class: 'review-list', rows: Math.min(16, lines.length + 1), readOnly: true,
                        value: lines.join('\n')})),
                [[t('cancel'), null, 'ghost'], [t('writeAnyway'), 'write', 'primary']]);
            if (action !== 'write') {
                return;
            }
        }
        const noTle = () => app.codeplug.satellites.filter((s) => !s.tle1.trim() || !s.tle2.trim());
        if (app.codeplug.satellites.length) { // the orbits as new as they get
            if (!app.tleCatalog || app.tleCatalog.error) {
                app.tleCatalog = null;
                await loadTleCatalog();
            }
            refreshOrbits(app.tleCatalog.map);
        }
        if (app.codeplug.satellitesDirty && noTle().length) {
            status(t('updateTle') + ' …');
            await fetchTles(noTle());
            if (noTle().length && !window.confirm(t('noTleWrite') + noTle().map((s) => s.name).join(', '))) {
                status('');
                return;
            }
        }
        if (!storeCodeplug()) {
            status('');
            return;
        }
        status(t('reading'));
        await app.link.saveSettings(); // the settings in the flash as the radio has them; nothing left to save at restart
        app.link.forget(); // before the speed probe, whose CRC replies count
        await fixedSpeedUp();
        const onRadio = await radioNow();
        const target = Uint8Array.from(onRadio);
        const ranges = L.ownedRanges(app.codeplug.channelsPerZone);
        if (app.codeplug.settings.dirty && app.codeplug.settings.valid) { // the radio's settings only when changed here
            ranges.push([SETTINGS, SETTINGS + SETTINGS_SIZE]);
        }
        if (app.codeplug.settings.dtmfDirty) { // the DTMF timing: else as the radio has it
            ranges.push([L.DTMF_DURATIONS, L.DTMF_DURATIONS + DTMF_DURATIONS_SIZE]);
        }
        if (app.codeplug.settings.extraDirty && app.codeplug.settings.extraValid) { // OpenDMR's extra options
            ranges.push([EXTRA_OPTIONS, EXTRA_OPTIONS + EXTRA_OPTIONS_SIZE]);
        }
        const cp = app.codeplug;
        ranges.push(...cp.customRanges); // the quick texts, the APRS configurations, when changed
        for (const [a, b] of ranges) {
            target.set(cp.img.subarray(a, b), a);
        }
        if (!await askFileSettings(cp, target)) {
            await app.link.closeScreen();
            status('');
            return;
        }
        // what this write sends: the records as last stored (a Save file meanwhile stores them again), the settings as
        // the radio will have them; an edit made from here on stays marked
        const sending = lastStored() + '\n' + settingsPart(target);
        if (!applyCustomBlocks(cp, target)) {
            await app.link.speedDown();
            await app.link.closeScreen();
            status('');
            return;
        }
        // what this write sends: a store() while it runs (Save file), or a text message deleted, adds more, kept for
        // the next one
        const sentRanges = new Set(cp.customRanges);
        const sentBlocks = [...cp.pendingBlocks];
        const sentDeletes = [...cp.smsDeletes];
        const sent = () => {
            cp.settings.fromFile = false; // answered
            cp.customRanges = cp.customRanges.filter((r) => !sentRanges.has(r));
            cp.smsDeletes = cp.smsDeletes.filter((m) => !sentDeletes.includes(m));
            for (const [type, entry] of sentBlocks) {
                if (cp.pendingBlocks.get(type) === entry) {
                    cp.pendingBlocks.delete(type);
                }
            }
        };
        // the text messages deleted: only where the radio still has the one read (it may have taken new ones over
        // the oldest since)
        for (const m of sentDeletes) {
            if (SMS.sameRecord(onRadio, m)) {
                target[m.at] = 0;
            }
        }
        const sectors = [];
        for (const r of L.REGIONS) {
            for (let s = r.start / L.SECTOR; s < r.end / L.SECTOR; s++) {
                const a = s * L.SECTOR;
                if (target.subarray(a, a + L.SECTOR).some((v, i) => v !== onRadio[a + i])) {
                    sectors.push(s);
                }
            }
        }
        // the custom data's last sectors first: a new block's header, which joins it to the chain, goes last (as
        // custom_data.c), so a write cut short mostly leaves the radio's chain as it was
        const custom = (s) => (s * L.SECTOR >= L.CUSTOM_DATA) && (s * L.SECTOR < L.CUSTOM_DATA_END);
        sectors.sort((a, b) => ((custom(a) && custom(b)) ? b - a : a - b));
        app.radioImage = onRadio;
        if (sectors.length === 0) {
            sent();
            markKept('radio', sending);
            await app.link.speedDown();
            await app.link.closeScreen();
            status(t('nothingToWrite'));
            return;
        }
        status(t('writing'));
        writing = true;
        for (let i = 0; i < sectors.length; i++) {
            const a = sectors[i] * L.SECTOR;
            const data = target.subarray(a, a + L.SECTOR);
            if (app.link.crcs) { // read back with its CRC: a byte garbled on the cable would be written unseen
                await app.link.writeVerifiedSector(sectors[i], data);
            } else { // no 'D' 'K' answered (radioNow asked): a firmware before 0.4.0
                await app.link.writeSector(sectors[i], data);
            }
            progress(i + 1, sectors.length);
        }
        writing = false;
        app.radioImage = target; // what the radio has now
        sent();
        markKept('radio', sending);
        await app.link.speedDown();
        await app.link.restart();
        status(t('writeDone') + ` (${sectors.length} × 4 KB)`);
        toast(t('writeDone'));
    } catch (e) {
        if (writing) { // cut short: what the radio has is not known, marked until a read or a write
            markKept('radio', '?');
        }
        toast(t('error') + ': ' + e.message, 6000);
        status(t('error'));
        await speedBack();
    } finally {
        progress(0, 0);
        endTransfer();
    }
}

// The settings of an opened file aren't sent by themselves: where they differ from the radio's (target, its image) the
// user is asked, until a write of that file went through, and those picked go into target. false: the write is cancelled
async function askFileSettings(cp, target) {
    const radio = new RadioSettings(target);
    const differ = cp.settings.fromFile ? cp.settings.fileDifferences(radio) : [];
    if (differ.length) {
        await app.link.speedDown(); // the radio leaves a faster speed by itself after 5 s without a request
        const answer = await dialog(t('fileSettings'), el('div', {},
            el('p', {}, t('fileSettingsAsk')),
            el('div', {class: 'settings-diff'}, el('table', {class: 'grid'},
                el('thead', {}, el('tr', {}, ['fileSettingsName', 'fileSettingsFile', 'fileSettingsRadio']
                    .map((k) => el('th', {}, t(k))))),
                el('tbody', {}, differ.map((d) => el('tr', {}, el('td', {}, localText(d.item)),
                    el('td', {}, settingText(d.item, d.file)), el('td', {}, settingText(d.item, d.radio)))))))),
        [[t('cancel'), null, 'ghost'], [t('fileSettingsKeep'), 'keep'], [t('fileSettingsWrite'), 'write', 'primary']]);
        if (!answer) {
            return false;
        }
        if (answer === 'write') {
            differ.forEach((d) => radio.set(d.item.id, d.file));
        }
        await fixedSpeedUp();
    }
    return true;
}

// The changed custom data blocks into target, the radio's image: when its chain is broken where one needs a new place,
// the user is asked to clear the broken part (as storeCodeplug() for the image here). false: they said no
function applyCustomBlocks(cp, target) {
    try {
        cp.applyCustomBlocks(target);
        return true;
    } catch (e) {
        if (!(e instanceof CustomDataDamaged)) {
            throw e;
        }
        if (!window.confirm(t('customDamagedAsk').replace('{at}', '0x' + (e.at - L.CUSTOM_DATA).toString(16).toUpperCase()))) {
            toast(t('customDamagedNo'), 8000);
            return false;
        }
        cp.applyCustomBlocks(target, e.at); // for this write only
        return true;
    }
}

// The records into the image. Only when a change needs a new custom data block and that area is broken (#124: data
// where a free place should be) the user is asked to clear the broken part; once written, the radio's area is sound
// and nobody is asked again. false: they said no (nothing done)
export function storeCodeplug() {
    try {
        app.codeplug.store();
        noteStored(app.codeplug);
        return true;
    } catch (e) {
        if (!(e instanceof CustomDataDamaged)) {
            throw e;
        }
        if (!window.confirm(t('customDamagedAsk').replace('{at}', '0x' + (e.at - L.CUSTOM_DATA).toString(16).toUpperCase()))) {
            toast(t('customDamagedNo'), 8000);
            return false;
        }
        app.codeplug.repairCustomData(e.at);
        app.codeplug.store();
        noteStored(app.codeplug);
        return true;
    }
}

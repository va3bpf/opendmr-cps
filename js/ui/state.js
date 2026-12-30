// What the page parts share: the codeplug, the link, the radio, the tab shown; render() and counts()
// (app.js gives them); the connection state

import {Codeplug} from '../codeplug/codeplug.js';
import * as L from '../codeplug/layout.js';
import {DTMF_DURATIONS_SIZE, EXTRA_OPTIONS, EXTRA_OPTIONS_SIZE, RadioSettings, SETTINGS, SETTINGS_SIZE}
    from '../codeplug/settings.js';
import {t} from '../i18n.js';
import {$, el, fitTopbar, status, toast} from './dom.js';

export const app = {
    codeplug: new Codeplug(),
    link: null,
    radioImage: null, // the image as last read from the radio (or written to it): sectors with its CRC need no read
    tab: 'channels',
    selectedChannel: null, // the channel being edited
    selectedVfo: 0,
    radio: null, // what the connected radio reports (link.js radioInfo)
    radioLangs: null, // what the radio has: {slots: [header or null] x 8, fonts: [directory entries]}; null: not read
    rxLog: null, // the last status
    tleCatalog: null,
    busy: false, // a codeplug read or write is running (beginTransfer())
};

// The start of a file name: the codeplug's callsign, else the given word
export function fileStem(fallback) {
    return app.codeplug.general.callsign || fallback;
}

// render() and counts() are app.js's: the pages call them from here
const hooks = {render: () => {}, counts: () => {}};

export function setHooks(given) {
    Object.assign(hooks, given);
}

export function render() {
    hooks.render();
}

export function counts() {
    hooks.counts();
}

// Firmware commits of the OpenDMR releases (github.com/va3bpf/OpenDMR/releases): the radio reports only its commit
const RELEASES = {df876250: '0.2.0', '0e23d9f5': '0.1.0'};

export function firmwareRelease(git) {
    const hit = Object.keys(RELEASES).find((c) => git.startsWith(c) || c.startsWith(git));
    return hit ? 'v' + RELEASES[hit] : '';
}

export function buildTime(build) { // "yyyymmddhhmmss"
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(build);
    return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : build;
}

export function showRadio() {
    const box = $('radioInfo');
    box.replaceChildren();
    if (!app.radio) {
        return;
    }
    const release = firmwareRelease(app.radio.git);
    box.append(el('span', {class: 'chip'},
        el('b', {}, 'DM-32'),
        el('span', {}, `${t('firmware')} ${release || app.radio.git}`),
        el('span', {class: 'dim'}, buildTime(app.radio.build))));
}

// The radio answering over the connected port (OpenDMR running): what the codeplug, DMR ID, language and debug
// transfers need. The port can be connected without it (a stock radio, a radio off for the flasher's bootloader).
export function online() {
    return !!(app.link?.connected && !app.link.suspended && app.radio);
}

// One codeplug transfer at a time: two would take each other's replies, and a write sends app.codeplug as it is when
// it reads it, so New, Open and Import CSV wait too; the other transfers check it (linkFree()).
export function linkFree() { // false: a codeplug transfer runs (the user is told)
    if (app.busy) {
        toast(t('flBusy'));
        return false;
    }
    return true;
}

export function beginTransfer() {
    if (!linkFree()) {
        return false;
    }
    app.busy = true;
    transferButtons();
    return true;
}

export function endTransfer() {
    app.busy = false;
    transferButtons();
    if ((app.tab === 'languages' && !app.radioLangs) || (app.tab === 'debug' && !app.rxLog)) {
        render(); // the read the page makes when shown, skipped while the transfer ran
    }
}

function transferButtons() {
    $('btnRead').disabled = !online() || app.busy;
    $('btnWrite').disabled = !online() || app.busy;
    for (const id of ['btnNew', 'btnOpen', 'btnCsvImport']) {
        $(id).disabled = app.busy;
    }
}

export function setConnected(on) {
    const b = $('btnConnect');
    b.querySelector('span').dataset.i18n = on ? 'disconnect' : 'connect';
    b.querySelector('span').textContent = t(on ? 'disconnect' : 'connect');
    transferButtons();
    $('linkDot').classList.toggle('on', on);
    fitTopbar(); // Disconnect is longer than Connect
    if (!on) {
        app.radio = null;
        app.rxLog = null;
        app.radioLangs = null;
        showRadio();
        status(t('notConnected'));
    }
    if (app.tab === 'dmrIds' || app.tab === 'sstv' || app.tab === 'debug' || app.tab === 'languages' || app.tab === 'flasher') { // their buttons and "not connected" follow the link (debug: its status)
        render();
    }
}

/* ---- changes not kept yet ---- */

// The codeplug's data as one string: the records and interface language (recordsPart: what store() puts in the
// image), then the settings bytes. Left out: bookkeeping, the pages' table rows, catalog numbers (from the presets, not
// stored) and raw (bytes this editor neither shows nor changes). A field added later counts until left out here.
const NOT_DATA = new Set(['img', 'settings', 'customRanges', 'pendingBlocks', 'smsDeletes', 'raw', 'row', 'catalog']);
const SETTINGS_RANGES = [[SETTINGS, SETTINGS_SIZE], [EXTRA_OPTIONS, EXTRA_OPTIONS_SIZE],
    [L.DTMF_DURATIONS, DTMF_DURATIONS_SIZE]];
const hex = (b) => Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');

export function dataPart(cp) {
    return JSON.stringify(cp, (k, v) => {
        if (NOT_DATA.has(k) || /Dirty$|Read$|^had[A-Z]/.test(k)) {
            return undefined;
        }
        if (ArrayBuffer.isView(v)) {
            return hex(v);
        }
        return (v && typeof v === 'object' && !Array.isArray(v)) ? // the same records in any key order
            Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v;
    });
}

export function recordsPart(cp) {
    return dataPart(cp) + '\n' + cp.settings.language;
}

export function settingsPart(img) {
    return SETTINGS_RANGES.map(([a, n]) => hex(img.subarray(a, a + n))).join(' ');
}

export function snapshot(cp) {
    return recordsPart(cp) + '\n' + settingsPart(cp.img);
}

// The settings as a write leaves them on the radio (radio.js writeRadio()): the editor's where changed here, else the
// radio's own as last read or written
function radioSettingsPart(cp) {
    const s = cp.settings;
    const sent = [s.dirty && s.valid, s.extraDirty && s.extraValid, s.dtmfDirty]; // as SETTINGS_RANGES
    const radio = app.radioImage ?? cp.img;
    return SETTINGS_RANGES.map(([a, n], i) => hex((sent[i] ? cp.img : radio).subarray(a, a + n))).join(' ');
}

// The same as RadioSettings, null when not known: a file opened, the radio not read yet
export function radioSettings() {
    const s = app.codeplug.settings;
    if (s.dirty && s.valid) {
        return s;
    }
    return app.radioImage ? new RadioSettings(app.radioImage) : null;
}

// The records as last put in the image (storeCodeplug(): Save file, Export CSV, Write radio): what a write sends
let stored = null;

export function noteStored(cp) {
    stored = recordsPart(cp);
}

export const lastStored = () => stored;

// What was kept, as snapshot() made it: file: the codeplug as last saved to a file, opened, made new or read; radio:
// what Write radio last sent, or Read radio read, its settings as the radio has them (null: neither yet). The marks
// compare: an edit put back, or a value set again, leaves none, and the pages need not report their edits.
const kept = {file: snapshot(app.codeplug), radio: null};

export function markKept(where, snap = snapshot(app.codeplug)) {
    kept[where] = snap;
    checkUnsaved();
}

export function unsaved() {
    const cp = app.codeplug;
    const records = recordsPart(cp);
    return {file: kept.file !== null && (records + '\n' + settingsPart(cp.img)) !== kept.file,
        radio: kept.radio !== null && (records + '\n' + radioSettingsPart(cp)) !== kept.radio};
}

// The dot on Save file and on Write radio, its text for the tooltip and screen readers; "● " before the tab's title
export function showUnsaved() {
    const now = unsaved();
    for (const [id, on, key] of [['btnSave', now.file, 'unsavedFile'], ['btnWrite', now.radio, 'unsavedRadio']]) {
        const b = $(id);
        b.classList.toggle('unsaved', on);
        if (on) {
            b.title = t(key);
            b.setAttribute('aria-describedby', key);
        } else {
            b.removeAttribute('title');
            b.removeAttribute('aria-describedby');
        }
    }
    document.title = ((now.file || now.radio) ? '● ' : '') + document.title.replace(/^● /, '');
}

// Checked once after what can change the codeplug: a change or a click (the handlers have run); typing and the page
// drawn again, when they pause (some fields keep every key and redraw); the waits that end in a change call it too
let checkQueued = false;
let typing = null;

export function checkUnsaved() {
    if (!checkQueued) {
        checkQueued = true;
        setTimeout(() => {
            checkQueued = false;
            showUnsaved();
        }, 0);
    }
}

export function watchUnsaved() {
    const later = () => {
        clearTimeout(typing);
        typing = setTimeout(checkUnsaved, 250);
    };
    document.addEventListener('change', checkUnsaved, true);
    document.addEventListener('click', checkUnsaved, true);
    document.addEventListener('input', later, true);
    new MutationObserver(later).observe($('content'), {childList: true, subtree: true});
}

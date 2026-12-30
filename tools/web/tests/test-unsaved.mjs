// The marks of changes not kept (js/ui/state.js): the dot on Save file (changes not saved to a file) and on Write
// radio (not written to the radio), with their texts. The edits listed below mark; an edit to the same value, or put
// back, does not; a file saved, opened, a radio read or written clears what it keeps, a failed or cancelled one
// nothing, and an edit the write didn't send stays marked. Node 18.19 or 20.6 and later (module.register).
import assert from 'node:assert/strict';
import {register} from 'node:module';

// js/lang/index.js is made by serve.py / build.py: the four languages here
const langs = ['en', 'es', 'ru', 'zh'].map((c) => new URL(`../../../js/lang/${c}.js`, import.meta.url).href);
const index = 'data:text/javascript,' + encodeURIComponent(langs.map((u, i) => `import {LANG as L${i}} from '${u}';`)
    .join('') + `export const LANGS = [${langs.map((_, i) => 'L' + i).join(', ')}];`);
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(specifier, context, next) {
    return specifier === './lang/index.js' ? {url: ${JSON.stringify(index)}, shortCircuit: true} : next(specifier, context);
}`));

// A small DOM: what the page's code touches, and the dialogs it opens (press() answers the last one)
class FakeNode {
    constructor(tag) {
        Object.assign(this, {tagName: tag, children: [], attrs: {}, listeners: {}, style: {}, hidden: false,
            disabled: false, textContent: '', title: '', classes: new Set()});
        this.classList = {toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)),
            add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c),
            contains: (c) => this.classes.has(c)};
    }
    append(...c) {
        this.children.push(...c);
    }
    remove() {}
    addEventListener(k, f) {
        (this.listeners[k] ??= []).push(f);
    }
    fire(k) {
        (this.listeners[k] ?? []).forEach((f) => f({preventDefault() {}, stopPropagation() {}}));
    }
    click() {
        this.fire('click');
    }
    setAttribute(k, v) {
        this.attrs[k] = String(v);
    }
    getAttribute(k) {
        return this.attrs[k] ?? null;
    }
    removeAttribute(k) {
        delete this.attrs[k];
        if (k === 'title') {
            this.title = '';
        }
    }
    querySelector() {
        return new FakeNode('span');
    }
    showModal() {
        dialogs.push(this);
    }
    close() {
        this.fire('close');
    }
}
const dialogs = [];
const elements = {};
globalThis.Node = FakeNode;
globalThis.document = {getElementById: (id) => (elements[id] ??= new FakeNode('div')), addEventListener() {},
    createElement: (tag) => new FakeNode(tag), body: new FakeNode('body'), documentElement: {}, title: 'OpenDMR CPS',
    querySelectorAll: () => [], querySelector: () => new FakeNode('div')};
globalThis.window = {addEventListener() {}, isSecureContext: true, confirm: () => true};
globalThis.localStorage = {getItem: () => null, setItem() {}};
Object.defineProperty(globalThis, 'navigator', {value: {languages: ['en']}, configurable: true});
let downloaded = null; // the last file saved
URL.createObjectURL = (blob) => {
    downloaded = blob;
    return 'blob:file';
};
URL.revokeObjectURL = () => {};

function press(label) { // a button of the dialog open
    const d = dialogs.pop();
    const find = (n) => (n instanceof FakeNode ? ((n.tagName === 'button' && n.children.includes(label)) ? n :
        n.children.map(find).find(Boolean)) : null);
    const b = find(d);
    assert.ok(b, `a "${label}" button`);
    b.click();
}

const {Codeplug, CustomDataDamaged, newAprsConfig} = await import('../../../js/codeplug/codeplug.js');
const L = await import('../../../js/codeplug/layout.js');
const CSV = await import('../../../js/codeplug/csv.js');
const {SETTINGS} = await import('../../../js/codeplug/settings.js');
const {setLanguage, t} = await import('../../../js/i18n.js');
const {app, checkUnsaved, markKept, showUnsaved, snapshot} = await import('../../../js/ui/state.js');
const {openFile, saveFile} = await import('../../../js/ui/files.js');
const {readRadio, writeRadio} = await import('../../../js/ui/radio.js');
const {refreshOrbits} = await import('../../../js/ui/pages/satellites.js');

const save = document.getElementById('btnSave');
const write = document.getElementById('btnWrite');
const shown = () => {
    showUnsaved();
    return {file: save.classList.contains('unsaved'), radio: write.classList.contains('unsaved')};
};
const marks = (file, radio, why) => assert.deepEqual(shown(), {file, radio}, why);

// a codeplug with a bit of everything
function sample() {
    const cp = new Codeplug();
    cp.img.fill(0, SETTINGS, SETTINGS + 108); // the radio's settings, read (settings.c magic 0x477B)
    cp.img[SETTINGS] = 0x7B;
    cp.img[SETTINGS + 1] = 0x47;
    for (let n = 1; n <= 5; n++) {
        cp.channels.push(Object.assign(Codeplug.newChannel(n), {name: 'CH' + n, rx: 145000000 + (n * 25000),
            tx: 145000000 + (n * 25000)}));
    }
    cp.contacts.push({index: 1, name: 'TG 91', id: 91, callType: 'group', timeslot: 0},
        {index: 2, name: 'TG 3100', id: 3100, callType: 'group', timeslot: 0});
    cp.zones.push({name: 'Zone A', channels: [1, 2, 3]});
    cp.rxGroups.push({number: 1, name: 'List', contacts: [1, 2]});
    cp.general.callsign = 'N0CALL';
    cp.store();
    return new Codeplug(cp.img);
}

/* ---- the snapshot: data only ---- */

{
    const cp = sample();
    const before = snapshot(cp);
    cp.store();
    assert.equal(snapshot(cp), before, 'store() changes no data');
    cp.aprsDirty = true;
    cp.themesDirty = true;
    cp.customRanges.push([0, 1]);
    cp.pendingBlocks.set(1, {bytes: new Uint8Array(1), what: 'x'});
    cp.smsDeletes.push({at: 0}); // the inbox shows a delete; this list is what a write still has to do
    cp.channels[0].row = new FakeNode('tr'); // a page's table row kept on the record
    cp.channels[1].row = null;
    cp.channels[2] = Object.fromEntries(Object.entries(cp.channels[2]).reverse()); // keys in another order
    assert.equal(snapshot(cp), before, 'bookkeeping is not data');
}

/* ---- every kind of edit marks; the same value, or one put back, does not ---- */

app.codeplug = sample();
markKept('file');
markKept('radio');
marks(false, false, 'a codeplug loaded: nothing marked');

const edits = {
    'a channel field': (cp) => { cp.channels[0].name = 'Other'; },
    'a channel added': (cp) => { cp.channels.push(Codeplug.newChannel(cp.freeChannelNumber())); },
    'a channel deleted': (cp) => { cp.channels.pop(); },
    'a contact added': (cp) => { cp.contacts.push({index: 3, name: 'New', id: 9, callType: 'private', timeslot: 0}); },
    'a contact deleted': (cp) => { cp.contacts.shift(); },
    'a zone reordered': (cp) => { cp.zones[0].channels.reverse(); },
    'a TG list reordered': (cp) => { cp.rxGroups[0].contacts.reverse(); },
    'a VFO': (cp) => { cp.vfos[1].rx += 12500; },
    'the callsign': (cp) => { cp.general.callsign = 'N1CALL'; },
    'a radio setting (in the image)': (cp) => { cp.settings.set('eco', (cp.settings.get('eco') + 1) % 6); },
    'an OpenDMR extra option': (cp) => { cp.settings.set('p25IdLookup', cp.settings.get('p25IdLookup') ? 0 : 1); },
    'the DTMF timing': (cp) => { cp.settings.set('dtmfTail', (cp.settings.get('dtmfTail') + 1) % 11); },
    'the interface language': (cp) => { cp.settings.set('language', cp.settings.language === 'zh' ? 'en' : 'zh'); },
    'a satellite': (cp) => { cp.satellites.push({name: 'SAT', catalog: 1, tle1: '', tle2: ''}); },
    'a scan lockout': (cp) => { cp.lockouts.push(145500000); },
    'a quick text': (cp) => { cp.sms.presets[0] = 'Hello'; },
    'the boot image': (cp) => { cp.bootImage = new Uint8Array(16).fill(1); },
    'a text message deleted': (cp) => {
        cp.sms.inbox.push({at: 1, text: 'Hi'});
        markKept('file');
        markKept('radio');
        cp.smsDeletes.push(cp.sms.inbox[0]);
        cp.sms.inbox = cp.sms.inbox.slice(1);
    },
    'the D-STAR settings': (cp) => { cp.dstar.message = 'Hello'; },
    'a theme': (cp) => { cp.themes.builtin[0].hidden = !cp.themes.builtin[0].hidden; },
    'an APRS configuration added': (cp) => { cp.aprsConfigs.push({index: 1, ...newAprsConfig()}); },
    'the NXDN ID': (cp) => { cp.general.nxdnId = 1234; },
    'a zone added': (cp) => { cp.zones.push({name: 'Zone B', channels: [4]}); },
    'a zone deleted': (cp) => { cp.zones.pop(); },
    'a TG list added': (cp) => { cp.rxGroups.push({number: 2, name: 'Two', contacts: [1]}); },
    'a TG list deleted': (cp) => { cp.rxGroups.pop(); },
};
for (const [what, edit] of Object.entries(edits)) {
    app.codeplug = sample();
    markKept('file');
    markKept('radio');
    edit(app.codeplug);
    marks(true, true, what + ' marks both');
}

{ // a bulk change: an import of a CSV file
    app.codeplug = sample();
    markKept('file');
    markKept('radio');
    const text = 'Contact Name,ID,ID Type,TS Override\nTG 9,9,Group,Disabled\n';
    CSV.importCsv(app.codeplug, [{name: 'Contacts.csv', text}],
        {replace: false, newChannel: (n) => Codeplug.newChannel(n)});
    marks(true, true, 'a CSV import marks');
}

app.codeplug = sample();
markKept('file');
markKept('radio');
const cp0 = app.codeplug;
cp0.channels[0].name = `${cp0.channels[0].name}`;
cp0.settings.set('eco', cp0.settings.get('eco'));
marks(false, false, 'a value set to what it was marks nothing');
const was = cp0.channels[1].rx;
cp0.channels[1].rx = was + 25000;
marks(true, true, 'an edit marks');
cp0.channels[1].rx = was;
marks(false, false, 'and put back, clears');

/* ---- the texts, in every language ---- */

cp0.channels[1].name = 'Edited';
marks(true, true);
for (const code of ['en', 'es', 'ru', 'zh']) {
    setLanguage(code);
    shown();
    assert.equal(save.title, t('unsavedFile'), code + ': Save file tells why');
    assert.equal(write.title, t('unsavedRadio'), code + ': Write radio tells why');
    const {LANG} = await import(`../../../js/lang/${code}.js`);
    assert.ok(LANG.texts.unsavedFile && LANG.texts.unsavedRadio, code + ' has both texts');
}
setLanguage('en');
assert.equal(save.getAttribute('aria-describedby'), 'unsavedFile', 'a screen reader reads the text');
assert.equal(document.title, '● OpenDMR CPS', 'the tab shows it');
cp0.channels[1].name = 'CH2';
marks(false, false);
assert.equal(save.title, '', 'no text when nothing is marked');
assert.equal(save.getAttribute('aria-describedby'), null);
assert.equal(document.title, 'OpenDMR CPS');

{ // checkUnsaved(): the mark follows once the handlers have run
    cp0.channels[1].name = 'Later';
    checkUnsaved();
    checkUnsaved();
    assert.equal(save.classList.contains('unsaved'), false, 'not yet');
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(save.classList.contains('unsaved'), true, 'then shown');
    cp0.channels[1].name = 'CH2';
}

{ // orbits fetched after a wait (the satellites page may be gone): marked without a click or a page drawn
    app.codeplug = sample();
    app.codeplug.satellites.push({name: 'SAT', catalog: 7, tle1: '1 old', tle2: '2 old'});
    markKept('file');
    markKept('radio');
    marks(false, false);
    await new Promise((resolve) => setTimeout(resolve, 0)); // nothing queued
    const line1 = '1 00007U 00000A   26340.50000000  .00000000  00000-0  00000-0 0  9990';
    const line2 = '2 00007  97.0000 100.0000 0001000  90.0000 270.0000 15.00000000    05';
    assert.equal(refreshOrbits(new Map([[7, {line1, line2}]])), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual([save.classList.contains('unsaved'), write.classList.contains('unsaved')], [true, true],
        'fresh orbits mark');
}

/* ---- Save file and Open file: the file's mark only ---- */

app.codeplug = sample();
markKept('file');
markKept('radio');
app.codeplug.channels[0].name = 'Saved';
marks(true, true);
saveFile();
marks(false, true, 'saved to a file: the radio still has the old one');
app.codeplug.channels[0].name = 'Again';
marks(true, true, 'an edit after saving marks again');
const savedFile = downloaded;
URL.createObjectURL = () => {
    throw new Error('no blob URLs');
};
assert.throws(saveFile);
marks(true, true, 'a file that could not be handed over leaves the mark');
URL.createObjectURL = (blob) => {
    downloaded = blob;
    return 'blob:file';
};
window.confirm = () => false; // the custom data broken and the user says no: nothing saved
const store = app.codeplug.store;
app.codeplug.store = () => {
    throw new CustomDataDamaged(L.CUSTOM_DATA + 16);
};
saveFile();
marks(true, true, 'a save refused leaves the mark');
app.codeplug.store = store;
window.confirm = () => true;
const another = sample();
another.channels[0].name = 'Another';
another.store();
await openFile(new Blob([new TextEncoder().encode('OPENDMR-CPS 1\n'), another.img]));
assert.equal(app.codeplug.channels[0].name, 'Another');
marks(false, true, 'another file opened: nothing to save, but not what the radio has');
await openFile(savedFile);
marks(false, true);
await openFile(new Blob([new Uint8Array(10)]));
marks(false, true, 'a bad file changes nothing');

/* ---- the radio: read, write, failed, cancelled, edited meanwhile ---- */

const flash = sample().img.slice(); // the radio's
let gate = null; // a promise the write waits for, sector by sector
let fail = false;
app.radio = {radioType: 11};
app.link = {connected: true, suspended: false, baud: 115200, crcs: false,
    saveSettings: async () => {}, forget() {}, fixedSpeed: () => null, speedDown: async () => {},
    closeScreen: async () => {}, restart: async () => {}, sectorCrc: async () => null,
    readRegion: async (img, start, end) => img.set(flash.subarray(start, end), start),
    writeSector: async (s, data) => {
        await gate;
        if (fail) {
            throw new Error('cable');
        }
        flash.set(data, s * L.SECTOR);
    }};

app.codeplug.channels[0].name = 'Unsaved';
marks(true, true);
await readRadio();
marks(false, false, 'a radio read: nothing marked');

app.codeplug.channels[0].name = 'Written';
marks(true, true);
await writeRadio();
marks(true, false, 'written to the radio: not to a file');

{ // a radio setting changed while the write still reads the radio: sent with it; put back after, the radio differs
    const eco = app.codeplug.settings.get('eco');
    app.codeplug.settings.set('eco', (eco + 1) % 6);
    let go;
    const reading = new Promise((resolve) => {
        go = resolve;
    });
    const readRegion = app.link.readRegion;
    app.link.readRegion = async (...a) => {
        await reading;
        return readRegion(...a);
    };
    const busy = writeRadio();
    await new Promise((resolve) => setTimeout(resolve, 0));
    app.codeplug.settings.set('eco', (eco + 2) % 6); // the write has stored the records but not built what it sends
    const name = app.codeplug.channels[3].name;
    app.codeplug.channels[3].name = 'Late'; // stored already: not sent
    go();
    await busy;
    app.link.readRegion = readRegion;
    assert.equal(new Codeplug(flash.slice()).settings.get('eco'), (eco + 2) % 6, 'the later value was sent');
    assert.equal(new Codeplug(flash.slice()).channels[3].name, name, 'the later name was not');
    marks(true, true, 'the name not sent stays marked');
    app.codeplug.channels[3].name = name;
    marks(true, false, 'what was sent is kept');
    app.codeplug.settings.set('eco', (eco + 1) % 6);
    marks(true, true, 'put back to the value before: not what the radio has');
    app.codeplug.settings.set('eco', (eco + 2) % 6);
}

// a write held while it reads the radio (or, phase 'writeSector', while it writes its first sector); edit() runs
// meanwhile
async function whileWriting(edit, phase = 'readRegion') {
    let go;
    const held = new Promise((resolve) => {
        go = resolve;
    });
    const call = app.link[phase];
    let first = true;
    app.link[phase] = async (...a) => {
        if (first) {
            first = false;
            await held;
        }
        return call(...a);
    };
    const busy = writeRadio();
    for (let i = 0; i < 5 && first; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    assert.ok(!first, 'held in ' + phase);
    edit();
    go();
    await busy;
    app.link[phase] = call;
}

{ // an edit saved while the write sends its sectors: not sent, so still marked for the radio
    const name = app.codeplug.channels[0].name;
    app.codeplug.channels[0].name = 'Before';
    await whileWriting(() => {
        app.codeplug.channels[0].name = 'During';
        saveFile();
    }, 'writeSector');
    assert.equal(new Codeplug(flash.slice()).channels[0].name, 'Before');
    marks(false, true, 'saved, not sent');
    app.codeplug.channels[0].name = name;
    await writeRadio();
    saveFile();
    marks(false, false);
}

{ // the restart fails after every sector is written: what was sent is kept
    const name = app.codeplug.channels[0].name;
    app.codeplug.channels[0].name = 'Restart';
    const restart = app.link.restart;
    app.link.restart = async () => {
        throw new Error('restart');
    };
    await writeRadio();
    app.link.restart = restart;
    assert.equal(new Codeplug(flash.slice()).channels[0].name, 'Restart');
    marks(true, false, 'written, though the restart failed');
    app.codeplug.channels[0].name = name;
    await writeRadio();
    saveFile();
}

{ // catalog numbers, filled in from the presets when the Satellites page shows, are not stored: no mark
    app.codeplug.satellites.push({name: 'SAT', catalog: '', tle1: '', tle2: ''});
    await writeRadio();
    saveFile();
    marks(false, false);
    app.codeplug.satellites.at(-1).catalog = '43017';
    marks(false, false, 'a catalog number filled in');
    app.codeplug.satellites.pop();
    await writeRadio();
    saveFile();
}

{ // Save file while a write reads the radio: the write sends the image as that save stored it
    const name = app.codeplug.channels[0].name;
    app.codeplug.channels[0].name = 'First';
    await whileWriting(() => {
        app.codeplug.channels[0].name = 'Second';
        saveFile();
    });
    assert.equal(new Codeplug(flash.slice()).channels[0].name, 'Second');
    marks(false, false, 'what was sent is kept');
    app.codeplug.channels[0].name = 'First';
    marks(true, true, 'the name before: not what the radio has');
    app.codeplug.channels[0].name = name;
    await writeRadio();
}

{ // the interface language changed while a write reads the radio: not sent (stored before), stays marked
    const was = app.codeplug.settings.language;
    await whileWriting(() => app.codeplug.settings.set('language', was === 'es' ? 'en' : 'es'));
    assert.equal(new Codeplug(flash.slice()).settings.language, was, 'not sent');
    marks(true, true, 'the language not sent stays marked');
    await writeRadio();
    assert.notEqual(new Codeplug(flash.slice()).settings.language, was, 'the next write sends it');
    marks(true, false);
    app.codeplug.settings.set('language', was);
    await writeRadio();
}

{ // a write cut short after a sector: what the radio has is not known, an edit put back stays marked
    const name = app.codeplug.channels[0].name;
    const callsign = app.codeplug.general.callsign;
    app.codeplug.channels[0].name = 'Partly';
    app.codeplug.general.callsign = 'N9CUT';
    const writeSector = app.link.writeSector;
    let n = 0;
    app.link.writeSector = async (...a) => {
        if (n++ > 0) {
            throw new Error('cable');
        }
        return writeSector(...a);
    };
    await writeRadio();
    app.link.writeSector = writeSector;
    app.codeplug.channels[0].name = name;
    app.codeplug.general.callsign = callsign;
    marks(true, true, 'put back after a write cut short: still marked');
    await writeRadio();
    marks(true, false, 'a write clears it');
}
saveFile();
marks(false, false, 'and saved');

fail = true;
app.codeplug.channels[0].name = 'Fails';
await writeRadio();
marks(true, true, 'a write that fails leaves the mark');
fail = false;

app.codeplug.channels[1].tx = 1; // a frequency the radio can't use: the review asks
const writing = writeRadio();
await new Promise((resolve) => setTimeout(resolve, 0));
press(t('cancel'));
await writing;
marks(true, true, 'a write cancelled leaves the mark');
app.codeplug.channels[1].tx = app.codeplug.channels[1].rx;

let open;
gate = new Promise((resolve) => {
    open = resolve;
});
const slow = writeRadio();
await new Promise((resolve) => setTimeout(resolve, 0));
app.codeplug.channels[2].name = 'Meanwhile'; // while the sectors are written
open();
await slow;
gate = null;
marks(true, true, 'an edit made while writing stays marked');
const sentName = new Codeplug(flash.slice()).channels[0].name;
assert.equal(sentName, 'Fails', 'the write before it was sent');
app.codeplug.channels[2].name = 'CH3';
marks(true, false, 'that edit put back: the radio has the rest');

app.codeplug.channels[0].name = 'Elsewhere'; // and another CPS writes the same to the radio
marks(true, true);
const other = new Codeplug(flash.slice());
other.channels[0].name = 'Elsewhere';
other.store();
flash.set(other.img);
await writeRadio();
assert.equal(document.getElementById('status').textContent, t('nothingToWrite'));
marks(true, false, '"Nothing changed": the radio has it');

// Write radio, its question about the opened file's settings answered
async function writeAnswered(label) {
    const before = dialogs.length;
    const done = writeRadio();
    for (let i = 0; i < 50 && dialogs.length === before; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    press(label);
    await done;
}

{ // a file with other radio settings opened and written: asked, the radio keeps its own when told so; a setting
    // changed and put back is then sent as the file has it, so it is marked
    const file = new Codeplug(flash.slice());
    const eco = file.settings.get('eco');
    file.settings.set('eco', (eco + 1) % 6);
    file.store();
    await openFile(new Blob([new TextEncoder().encode('OPENDMR-CPS 1\n'), file.img]));
    await writeAnswered(t('fileSettingsKeep'));
    assert.equal(new Codeplug(flash.slice()).settings.get('eco'), eco, 'the radio kept its own');
    marks(false, false, 'nothing changed here to send');
    app.codeplug.settings.set('eco', (eco + 2) % 6);
    app.codeplug.settings.set('eco', (eco + 1) % 6);
    marks(false, true, 'put back, but the next write sends the file\'s value');
    await writeRadio();
    assert.equal(new Codeplug(flash.slice()).settings.get('eco'), (eco + 1) % 6);
    marks(false, false, 'sent');
}

{ // the file's settings written: those that differ only, not the radio's own nor the rest of its settings bytes
    const file = new Codeplug(flash.slice());
    const s = file.settings;
    const eco = (s.get('eco') + 1) % 6;
    s.set('eco', eco);
    s.set('txPower', 8);
    s.set('battCal', 9);
    s.set('gps', 3);
    s.set('dtmfRate', 9);
    file.img[SETTINGS + 4] ^= 0xFF; // no setting of the page
    file.store();
    const blob = new Blob([new TextEncoder().encode('OPENDMR-CPS 1\n'), file.img]);
    const before = flash.slice();
    await openFile(blob);
    await writeAnswered(t('cancel'));
    assert.deepEqual(flash, before, 'cancelled: nothing written');
    fail = true;
    await writeAnswered(t('fileSettingsWrite'));
    fail = false;
    assert.deepEqual(flash, before, 'failed');
    await writeAnswered(t('fileSettingsWrite')); // asked again
    const now = new Codeplug(flash.slice()).settings;
    assert.deepEqual([now.get('eco'), now.get('txPower'), now.get('dtmfRate')], [eco, 8, 9], "the file's");
    assert.notEqual(now.get('battCal'), 9, "the radio's own battery calibration");
    assert.notEqual(now.get('gps'), 3, "the radio's own GPS state");
    assert.equal(flash[SETTINGS + 4], before[SETTINGS + 4], 'the other bytes stay');
    const asked = dialogs.length;
    await writeRadio();
    assert.equal(dialogs.length, asked, 'written once: not asked again');
    await openFile(blob);
    await writeRadio();
    assert.equal(dialogs.length, asked, 'the same settings: not asked');
}

{ // a channel added here, written and saved, the file opened again: Write radio has nothing to send
    app.codeplug.channels.push(Codeplug.newChannel(app.codeplug.freeChannelNumber()));
    await writeRadio();
    saveFile();
    await openFile(downloaded);
    // a new channel reads back with its other modes' fields from the shared bytes: marked, nothing to send
    marks(false, true, 'a new channel read back');
    await writeRadio();
    assert.equal(document.getElementById('status').textContent, t('nothingToWrite'));
    marks(false, false, 'nothing to send: cleared');
}

app.codeplug = new Codeplug(); // New
markKept('file');
marks(false, true, 'New: not what the radio has');

console.log('unsaved marks: ok');
process.exit(0); // the radio's probe timer

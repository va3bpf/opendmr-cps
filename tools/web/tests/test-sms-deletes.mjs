// Text messages deleted and Write radio (js/ui/radio.js): a delete is written where the radio still has the message;
// one made while a write sends its sectors is kept for the next write. Node 18.19 or 20.6 and later (module.register).
import assert from 'node:assert/strict';
import {register} from 'node:module';

// js/lang/index.js is made by serve.py / build.py: the four languages here
const langs = ['en', 'es', 'ru', 'zh'].map((c) => new URL(`../../../js/lang/${c}.js`, import.meta.url).href);
const index = 'data:text/javascript,' + encodeURIComponent(langs.map((u, i) => `import {LANG as L${i}} from '${u}';`)
    .join('') + `export const LANGS = [${langs.map((_, i) => 'L' + i).join(', ')}];`);
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(specifier, context, next) {
    return specifier === './lang/index.js' ? {url: ${JSON.stringify(index)}, shortCircuit: true} : next(specifier, context);
}`));

// The DOM the write's code touches: status, progress, toasts
class FakeNode {
    constructor(tag) {
        Object.assign(this, {tagName: tag, children: [], style: {}, hidden: false, disabled: false, textContent: ''});
        this.classList = {toggle() {}, add() {}, remove() {}, contains: () => false};
    }
    append(...c) {
        this.children.push(...c);
    }
    remove() {}
    addEventListener() {}
    setAttribute() {}
    getAttribute() {
        return null;
    }
    removeAttribute() {}
    querySelector() {
        return new FakeNode('span');
    }
}
const elements = {};
globalThis.document = {getElementById: (id) => (elements[id] ??= new FakeNode('div')), addEventListener() {},
    createElement: (tag) => new FakeNode(tag), body: new FakeNode('body'), documentElement: {}, title: 'OpenDMR CPS',
    querySelectorAll: () => [], querySelector: () => new FakeNode('div')};
globalThis.window = {addEventListener() {}, isSecureContext: true, confirm: () => true};
globalThis.localStorage = {getItem: () => null, setItem() {}};
Object.defineProperty(globalThis, 'navigator', {value: {languages: ['en']}, configurable: true});

const {Codeplug} = await import('../../../js/codeplug/codeplug.js');
const L = await import('../../../js/codeplug/layout.js');
const SMS = await import('../../../js/codeplug/sms.js');
const {SETTINGS} = await import('../../../js/codeplug/settings.js');
const {app} = await import('../../../js/ui/state.js');
const {readRadio, writeRadio} = await import('../../../js/ui/radio.js');

// The radio: a codeplug with three messages in its inbox
const radio = new Codeplug();
radio.img.fill(0, SETTINGS, SETTINGS + 108); // the radio's settings, read (settings.c magic 0x477B)
radio.img[SETTINGS] = 0x7B;
radio.img[SETTINGS + 1] = 0x47;
radio.general.callsign = 'N0CALL';
radio.store();
for (let slot = 0; slot < 3; slot++) {
    const at = SMS.BOXES[0] + (slot * SMS.RECORD);
    radio.img.fill(0, at, at + SMS.RECORD);
    radio.img[at] = SMS.USED;
    radio.img[at + 4] = slot + 1; // seq
    radio.img.set(new TextEncoder().encode('Message ' + (slot + 1)), at + 48);
}
const flash = radio.img.slice();
let held = null; // a promise the sectors written wait for
let inSector = false; // a sector being written
app.radio = {radioType: 11};
app.link = {connected: true, suspended: false, baud: 115200, crcs: false,
    saveSettings: async () => {}, forget() {}, fixedSpeed: () => null, speedDown: async () => {},
    closeScreen: async () => {}, restart: async () => {}, sectorCrc: async () => null,
    readRegion: async (img, start, end) => img.set(flash.subarray(start, end), start),
    writeSector: async (s, data) => {
        inSector = true;
        await held;
        flash.set(data, s * L.SECTOR);
    }};
const onRadio = () => SMS.readBox(flash, 0).map((m) => m.text);
const remove = (text) => { // as the Text messages page's Delete selected
    const cp = app.codeplug;
    const m = cp.sms.inbox.find((x) => x.text === text);
    cp.smsDeletes.push(m);
    cp.sms.inbox = cp.sms.inbox.filter((x) => x !== m);
};

await readRadio();
assert.deepEqual(app.codeplug.sms.inbox.map((m) => m.text), ['Message 3', 'Message 2', 'Message 1']);

{ // deleted before the write: written
    remove('Message 1');
    await writeRadio();
    assert.deepEqual(onRadio(), ['Message 3', 'Message 2'], 'deleted on the radio');
    assert.equal(app.codeplug.smsDeletes.length, 0, 'nothing left to delete');
}

{ // deleted while the write sends its sectors: not in this write, kept for the next one
    app.codeplug.general.callsign = 'N1CALL'; // something to send
    let go;
    held = new Promise((resolve) => {
        go = resolve;
    });
    const writing = writeRadio();
    inSector = false;
    for (let i = 0; i < 20 && !inSector; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    assert.ok(inSector, 'the write is sending its sectors');
    remove('Message 3');
    go();
    await writing;
    held = null;
    assert.deepEqual(onRadio(), ['Message 3', 'Message 2'], 'not in the write running');
    assert.equal(app.codeplug.smsDeletes.length, 1, 'kept for the next write');
    await writeRadio();
    assert.deepEqual(onRadio(), ['Message 2'], 'the next write deletes it');
    assert.equal(app.codeplug.smsDeletes.length, 0);
}

{ // the radio has taken a new message over the one deleted: left alone
    remove('Message 2');
    const at = SMS.BOXES[0] + SMS.RECORD; // Message 2's slot
    flash[at + 4] = 9; // another message there now (seq 9)
    await writeRadio();
    assert.equal(flash[at], SMS.USED, 'the new message kept');
    assert.equal(app.codeplug.smsDeletes.length, 0);
}

console.log('SMS deletes: ok');
process.exit(0); // the radio's probe timer

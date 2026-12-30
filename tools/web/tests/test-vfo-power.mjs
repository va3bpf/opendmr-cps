// A VFO's power stored as 0 (the radio's default power, as older codeplugs have it) is shown as the default level, as
// the firmware takes it (vfo_screen.c), and kept 0 until a power is picked: the VFO page shown changes nothing written
// (the bug: it made the default its own, so Write radio sent it and the VFO no longer followed the default power).
// Node 18.19 or 20.6 and later (module.register).
import assert from 'node:assert/strict';
import {register} from 'node:module';

// js/lang/index.js is made by serve.py / build.py: English alone here
const en = new URL('../../../js/lang/en.js', import.meta.url).href;
const index = 'data:text/javascript,' + encodeURIComponent(`import {LANG} from '${en}'; export const LANGS = [LANG];`);
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(specifier, context, next) {
    return specifier === './lang/index.js' ? {url: ${JSON.stringify(index)}, shortCircuit: true} : next(specifier, context);
}`));

// A small DOM: what the VFO page builds
class FakeNode {
    constructor(tag) {
        Object.assign(this, {tagName: tag, children: [], attrs: {}, listeners: {}, style: {}, dataset: {},
            className: '', textContent: '', value: ''});
        this.classList = {toggle() {}, add() {}, remove() {}, contains: () => false};
    }
    append(...c) {
        this.children.push(...c);
    }
    replaceChildren(...c) {
        this.children = c;
    }
    replaceWith() {}
    remove() {}
    addEventListener(k, f) {
        (this.listeners[k] ??= []).push(f);
    }
    setAttribute(k, v) {
        this.attrs[k] = String(v);
    }
    querySelector() {
        return new FakeNode('span');
    }
    querySelectorAll() {
        return [];
    }
}
globalThis.Node = FakeNode;
globalThis.document = {getElementById: () => new FakeNode('div'), createElement: (tag) => new FakeNode(tag),
    addEventListener() {}, querySelector: () => new FakeNode('div'), querySelectorAll: () => [], body: new FakeNode('body')};
globalThis.window = {addEventListener() {}};
globalThis.localStorage = {getItem: () => null, setItem() {}};
Object.defineProperty(globalThis, 'navigator', {value: {languages: ['en']}, configurable: true});

const {Codeplug, POWER_LEVELS} = await import('../../../js/codeplug/codeplug.js');
const L = await import('../../../js/codeplug/layout.js');
const {SETTINGS} = await import('../../../js/codeplug/settings.js');
const {app} = await import('../../../js/ui/state.js');
const {viewVfo} = await import('../../../js/ui/pages/channels.js');

const nodes = (n) => (n instanceof FakeNode ? [n, ...n.children.flatMap(nodes)] : []);
// the power select: the one offering the power levels; what it shows and what it offers
function powerSelect(main) {
    const s = nodes(main).find((n) => n.tagName === 'select' &&
        n.children.some((o) => o.children.includes(POWER_LEVELS[POWER_LEVELS.length - 1])));
    assert.ok(s, 'a power select');
    const value = (o) => o.attrs.value ?? o.value;
    return {select: s, shown: value(s.children.find((o) => 'selected' in o.attrs || o.selected)),
        offered: s.children.map(value)};
}

// a codeplug whose radio settings were read (default power: 10 W, level 9), both VFOs at power 0
const img = Codeplug.blankImage();
img.fill(0, SETTINGS, SETTINGS + 108);
img[SETTINGS] = 0x7B; // settings.c magic 0x477B
img[SETTINGS + 1] = 0x47;
img[SETTINGS + 66] = 8; // txPower: 10 W
app.radioImage = Uint8Array.from(img); // as Read radio leaves it
app.codeplug = new Codeplug(img);
app.codeplug.vfos.forEach((v) => (v.power = 0));
assert.equal(app.codeplug.settings.valid, true);
const level = app.codeplug.settings.get('txPower') + 1;

app.selectedVfo = 0;
let main = new FakeNode('main');
viewVfo(main);
let p = powerSelect(main);
assert.equal(p.shown, String(level), 'VFO A shows the default power as its own');
assert.ok(!p.offered.includes('0'), 'a VFO offers the levels only, as the radio');
assert.equal(app.codeplug.vfos[0].power, 0, 'shown, VFO A keeps 0: it follows the default power');
app.codeplug.store();
assert.equal(app.codeplug.img[L.VFO_A + 25], 0, 'and is written so');

p.select.value = '3';
p.select.listeners.change.forEach((f) => f());
assert.equal(app.codeplug.vfos[0].power, 3, 'a power picked is the VFO\'s own');
main = new FakeNode('main');
viewVfo(main);
assert.equal(powerSelect(main).shown, '3', 'and shown');

// a file opened whose default power (10 W) differs from the radio's (+W-): the write leaves the radio's settings, so the
// radio's own default is the one shown, unless the setting is changed here (OpenDMR #804)
const shownB = () => {
    app.selectedVfo = 1;
    const m = new FakeNode('main');
    viewVfo(m);
    return powerSelect(m).shown;
};
app.radioImage[SETTINGS + 66] = 9;
assert.equal(shownB(), '10', "the radio's default, not the file's");
app.codeplug.settings.set('txPower', 8);
assert.equal(shownB(), '9', 'changed here: written, so shown');
app.codeplug.settings.dirty = false;

app.radioImage = null; // a file opened, no radio read: the default is not known
app.selectedVfo = 1;
main = new FakeNode('main');
viewVfo(main);
p = powerSelect(main);
assert.equal(p.shown, '0', 'not known: "from the radio"');
assert.equal(app.codeplug.vfos[1].power, 0);

console.log('VFO power: ok');
process.exit(0);

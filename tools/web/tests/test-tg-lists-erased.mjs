// Erased flash is no TG list (OpenDMR #815): a radio whose lists were never written (all 0xFF) had 76 of them, each with
// 32 contacts 65535; written back, they had a valid length byte over the same contacts.
import assert from 'node:assert/strict';
import {Codeplug} from '../../../js/codeplug/codeplug.js';
import {validateCodeplug} from '../../../js/codeplug/validate.js';
import * as L from '../../../js/codeplug/layout.js';

const END = L.RX_GROUPS + (L.RX_GROUPS_MAX * L.RX_GROUP_SIZE);
const groupWarnings = (cp) => validateCodeplug(cp).warnings.filter((w) => w.key === 'checkGroupContact');

// 1. Never written: no list, no warning; stored as not in use
{
    const img = Uint8Array.from(new Codeplug().img);
    img.fill(0xFF, L.RX_GROUP_LENGTHS, END);
    const cp = new Codeplug(img);
    assert.equal(cp.rxGroups.length, 0, 'no list');
    assert.equal(groupWarnings(cp).length, 0, 'no warning');
    cp.store();
    assert.ok(cp.img.subarray(L.RX_GROUP_LENGTHS, L.RX_GROUP_LENGTHS + L.RX_GROUPS_MAX).every((b) => b === 0));
}

// 2. Erased ones written back by the older CPS: length 33, no name, contacts 0xFFFF; a real list beside them stays
{
    const src = new Codeplug();
    src.rxGroups = [{number: 2, name: 'Real', contacts: [1, 2, 3]}, {number: 5, name: 'Empty', contacts: []}];
    src.store();
    const img = Uint8Array.from(src.img);
    img[L.RX_GROUP_LENGTHS + 75] = 33;
    img.fill(0xFF, END - L.RX_GROUP_SIZE, END);
    const cp = new Codeplug(img);
    assert.deepEqual(cp.rxGroups, [{number: 2, name: 'Real', contacts: [1, 2, 3]},
                                   {number: 5, name: 'Empty', contacts: []}]);
}

console.log('test-tg-lists-erased: ok');

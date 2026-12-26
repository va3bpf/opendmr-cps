// TG lists up to 64 talk groups (OpenDMR #525): the first 32 in the list's record, the rest in custom data block
// "DT" 16 as src/services/codeplug.c reads it; no block for lists of 32 or fewer; through a store and a new read.
import assert from 'node:assert/strict';
import {Codeplug} from '../../../js/codeplug/codeplug.js';
import * as L from '../../../js/codeplug/layout.js';
import * as TG from '../../../js/codeplug/tg_more.js';
import {u16} from '../../../js/codeplug/bytes.js';

const range = (from, n) => Array.from({length: n}, (_, i) => from + i);

// 1. The block's layout: version 1, 3 reserved, then 32 u16 a list
{
    const b = TG.writeMore([{number: 2, contacts: range(1, 40)}, {number: 3, contacts: range(1, 10)}]);
    assert.equal(b.length, 4 + (76 * 64), 'the firmware\'s block length');
    assert.equal(b[0], 1, 'version');
    const at = 4 + 64; // list 2
    assert.equal(u16(b, at), 33, 'place 33 first');
    assert.equal(u16(b, at + (2 * 7)), 40, 'place 40');
    assert.equal(u16(b, at + (2 * 8)), 0, '0 after the last one');
    assert.equal(u16(b, 4 + 128), 0, 'a short list: nothing');
    assert.deepEqual(TG.readMore(b, 2), range(33, 8));
    assert.deepEqual(TG.readMore(null, 2), [], 'no block: none');
}

// 2. A short list makes no block; a long one does, read back whole
{
    const cp = new Codeplug();
    cp.contacts = [];
    cp.rxGroups = [{number: 1, name: 'Short', contacts: range(1, 5)}];
    assert.equal(cp.pendingCustomBlocks().filter((b) => b.type === TG.TYPE).length, 0, 'no list over 32: no block');
    cp.rxGroups.push({number: 4, name: 'Long', contacts: range(100, 64)});
    assert.equal(cp.pendingCustomBlocks().filter((b) => b.type === TG.TYPE).length, 1, 'a list over 32: pending');
    cp.store();
    const rec = L.RX_GROUPS + (3 * L.RX_GROUP_SIZE);
    assert.equal(cp.img[L.RX_GROUP_LENGTHS + 3], 33, 'length byte as for 32 (older readers)');
    assert.equal(u16(cp.img, rec + 16 + 62), 131, 'record full: place 32');
    const again = new Codeplug(Uint8Array.from(cp.img));
    const long = again.rxGroups.find((g) => g.number === 4);
    assert.deepEqual(long.contacts, range(100, 64), '64 read back');
    assert.deepEqual(again.rxGroups.find((g) => g.number === 1).contacts, range(1, 5));
    assert.equal(again.pendingCustomBlocks().filter((b) => b.type === TG.TYPE).length, 0, 'read: not pending');

    // shortened to 32: the block (there) cleared for it
    long.contacts = long.contacts.slice(0, 32);
    assert.equal(again.pendingCustomBlocks().filter((b) => b.type === TG.TYPE).length, 1, 'block there: rewritten');
    again.store();
    const third = new Codeplug(Uint8Array.from(again.img));
    assert.equal(third.rxGroups.find((g) => g.number === 4).contacts.length, 32, 'no stale places 33 ..');
}

// 3. Places in the block are read only after a full record
{
    const cp = new Codeplug();
    cp.rxGroups = [{number: 1, name: 'A', contacts: range(1, 40)}];
    cp.store();
    cp.rxGroups = [{number: 1, name: 'A', contacts: range(1, 20)}];
    // the record now 20 long, the block left as it was (as an older CPS would leave it)
    const img = Uint8Array.from(cp.img);
    const rec = L.RX_GROUPS;
    img.fill(0, rec + 16 + 40, rec + 80);
    img[L.RX_GROUP_LENGTHS] = 21;
    assert.equal(new Codeplug(img).rxGroups[0].contacts.length, 20, 'record not full: block ignored');
}
console.log('TG lists 64: ok');

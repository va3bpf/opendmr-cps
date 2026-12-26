// D-STAR's repeaters and contacts (OpenDMR #592 / #524): the blocks as src/services/dstar_lists.c reads them, a
// channel's repeater number in byte 44, and both blocks through a store and a new read.
import assert from 'node:assert/strict';
import {Codeplug} from '../../../js/codeplug/codeplug.js';
import * as L from '../../../js/codeplug/layout.js';
import * as DL from '../../../js/codeplug/dstar_lists.js';

// 1. The repeaters' layout: version 1, 3 reserved, then (callsign 8 space padded, module, 3 reserved) a place
{
    const list = DL.readRepeaters(null);
    assert.equal(list.length, DL.REPEATERS_MAX, 'no block: every place empty');
    list[0] = {call: 'VA3XYZ', module: 'C'};
    list[2] = {call: 'bg8abc', module: 'B'};
    const b = DL.writeRepeaters(list);
    assert.equal(b.length, 388, 'the firmware\'s block length');
    assert.equal(b[0], 1, 'version');
    assert.equal(new TextDecoder().decode(b.subarray(4, 12)), 'VA3XYZ  ', 'first callsign, space padded');
    assert.equal(String.fromCharCode(b[12]), 'C', 'first module');
    assert.equal(new TextDecoder().decode(b.subarray(28, 36)), 'BG8ABC  ', 'third place, in capitals');
    assert.equal(b[16 + 8], 0x20, 'an empty place: no module');
    const back = DL.readRepeaters(b);
    assert.deepEqual(back[0], {call: 'VA3XYZ', module: 'C'});
    assert.deepEqual(back[1], {call: '', module: ''}, 'the empty place keeps its number');
    assert.deepEqual(back[2], {call: 'BG8ABC', module: 'B'});
    assert.ok(!DL.repeaterUsable({call: 'VA3XYZ', module: ''}), 'no module: not usable');
}

// 2. Contacts: (name 16, YOUR 8) packed from the first; one without YOUR left out (the radio stops at it)
{
    const b = DL.writeContacts([{name: 'REF001 C link', your: 'ref001cl'}, {name: 'nothing', your: '  '},
        {name: 'Joe', your: 'VA3JOE'}]);
    assert.equal(b.length, 1540, 'the firmware\'s block length');
    assert.equal(new TextDecoder().decode(b.subarray(4, 20)), 'REF001 C link   ', 'name, space padded');
    assert.equal(new TextDecoder().decode(b.subarray(20, 28)), 'REF001CL', 'YOUR in capitals');
    assert.equal(new TextDecoder().decode(b.subarray(44, 52)), 'VA3JOE  ', 'the empty one left out');
    assert.deepEqual(DL.readContacts(b), [{name: 'REF001 C link', your: 'REF001CL'}, {name: 'Joe', your: 'VA3JOE'}]);
    assert.deepEqual(DL.readContacts(null), [], 'no block: none');
}

// 3. A channel's repeater: bits 1 - 6 of byte 44 under the D-STAR tag, bit 0 via a repeater
{
    const cp = new Codeplug();
    const ch = Codeplug.newChannel(1);
    ch.mode = 'D-STAR';
    ch.dstarRepeater = true;
    ch.dstarRepeaterNumber = 3;
    cp.writeChannel(ch);
    const at = L.channelAddress(1);
    assert.equal(cp.img[at + 42], 0xB1, 'D-STAR tag');
    assert.equal(cp.img[at + 44], (3 << 1) | 1, 'repeater 3, via a repeater');
    const read = cp.readChannel(1);
    assert.equal(read.dstarRepeater, true);
    assert.equal(read.dstarRepeaterNumber, 3);
    ch.dstarRepeater = false;
    cp.writeChannel(ch);
    assert.equal(cp.readChannel(1).dstarRepeaterNumber, 3, 'kept while simplex');
    assert.equal(cp.readChannel(1).dstarRepeater, false);
    cp.img[at + 44] = 1; // an older CPS: the flag alone
    assert.equal(cp.readChannel(1).dstarRepeaterNumber, 0, 'older channel: the settings\' repeater');
}

// 4. Both lists stored as custom data blocks and read again from the image
{
    const cp = new Codeplug();
    assert.equal(cp.pendingCustomBlocks().filter((b) => b.type === DL.REPEATERS_TYPE).length, 0, 'nothing changed: no block');
    cp.dstarRepeaters[4] = {call: 'VA3XYZ', module: 'C'};
    cp.dstarContacts.push({name: 'Echo', your: '       E'});
    assert.deepEqual(cp.pendingCustomBlocks().map((b) => b.type).filter((t) => t >= DL.REPEATERS_TYPE &&
        t <= DL.CONTACTS_TYPE), [DL.REPEATERS_TYPE, DL.CONTACTS_TYPE], 'both pending');
    cp.store();
    const again = new Codeplug(Uint8Array.from(cp.img));
    assert.deepEqual(again.dstarRepeaters[4], {call: 'VA3XYZ', module: 'C'}, 'repeater read back');
    assert.deepEqual(again.dstarContacts, [{name: 'Echo', your: '       E'}], 'contact read back, leading spaces kept');
    assert.equal(again.pendingCustomBlocks().filter((b) => b.type === DL.CONTACTS_TYPE).length, 0, 'read: not pending');
}
console.log('D-STAR lists: ok');

// NXDN's rate (OpenDMR #372): NXDN48 / NXDN96 is flag3 bit 0x02 of the channel (byte 50, the firmware's
// codeplug_channel_nxdn96()). The CPS reads and writes it for NXDN channels only, keeps the P25 trunk bit beside it,
// and carries it through the CSV files ('NXDN Rate': 48 / 96; missing: 48).
import assert from 'node:assert/strict';
import {Codeplug} from '../../../js/codeplug/codeplug.js';
import {exportCsv, importCsv} from '../../../js/codeplug/csv.js';

const cp = new Codeplug();
const at = 0;
const roundTrip = (ch) => {
    const raw = Codeplug.newChannelBytes();
    const img = cp.img;
    cp.img = new Uint8Array(raw.length);
    cp.writeChannel({...ch, raw}, at);
    const back = cp.readChannel(ch.number, at);
    cp.img = img;
    return back;
};

// NXDN96 written as the bit, read back; NXDN48 without it
const nx = {...Codeplug.newChannel(1), name: 'NX', rx: 446000000, tx: 446000000, mode: 'NXDN'};
let back = roundTrip({...nx, nxdn96: true});
assert.equal(back.nxdn96, true);
assert.equal(back.raw[50] & 0x02, 0x02);
back = roundTrip({...nx, nxdn96: false});
assert.equal(back.nxdn96, false);
assert.equal(back.raw[50] & 0x02, 0);

// another mode: the bit cleared, the P25 trunk bit unaffected
back = roundTrip({...nx, mode: 'P25', nxdn96: true, p25Trunk: true});
assert.equal(back.raw[50] & 0x03, 0x01);

// CSV: exported as 96 / 48, imported back; an older file without the column gives NXDN48
const src = new Codeplug();
src.channels = [{...nx, number: 1, name: 'N96', nxdn96: true}, {...nx, number: 2, name: 'N48', nxdn96: false}];
const files = exportCsv(src);
const dst = new Codeplug();
const report = importCsv(dst, files, {replace: true, newChannel: (n) => Codeplug.newChannel(n)});
assert.deepEqual(report.errors, []);
assert.deepEqual(dst.channels.map((c) => [c.name, c.nxdn96]), [['N96', true], ['N48', false]]);
const old = new Codeplug();
importCsv(old, [{name: 'Channels.csv', text: 'Channel Number,Channel Name,Channel Type,Rx Frequency,RAN\n1,A,NXDN,446.0,1'}],
    {replace: true, newChannel: (n) => Codeplug.newChannel(n)});
assert.equal(old.channels[0].nxdn96, false);

console.log('NXDN rate: ok');

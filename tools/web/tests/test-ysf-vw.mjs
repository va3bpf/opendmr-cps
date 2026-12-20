// YSF's voice (OpenDMR #310): DN / VW is flag3 bit 0x04 of the channel (byte 50, the firmware's
// codeplug_channel_ysf_vw()). The CPS reads and writes it for YSF channels only, keeps the other flag3 bits beside it,
// and carries it through the CSV files ('YSF Voice': DN / VW; missing: DN).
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

// VW written as the bit, read back; DN without it
const ysf = {...Codeplug.newChannel(1), name: 'YS', rx: 439000000, tx: 434000000, mode: 'YSF'};
let back = roundTrip({...ysf, ysfVw: true});
assert.equal(back.ysfVw, true);
assert.equal(back.raw[50] & 0x04, 0x04);
back = roundTrip({...ysf, ysfVw: false});
assert.equal(back.ysfVw, false);
assert.equal(back.raw[50] & 0x04, 0);

// another mode: the bit cleared, NXDN96 beside it unaffected
back = roundTrip({...ysf, mode: 'NXDN', ysfVw: true, nxdn96: true});
assert.equal(back.raw[50] & 0x06, 0x02);

// CSV: exported as VW / DN, imported back; an older file without the column gives DN
const src = new Codeplug();
src.channels = [{...ysf, number: 1, name: 'YVW', ysfVw: true}, {...ysf, number: 2, name: 'YDN', ysfVw: false}];
const files = exportCsv(src);
const dst = new Codeplug();
const report = importCsv(dst, files, {replace: true, newChannel: (n) => Codeplug.newChannel(n)});
assert.deepEqual(report.errors, []);
assert.deepEqual(dst.channels.map((c) => [c.name, c.ysfVw]), [['YVW', true], ['YDN', false]]);
const old = new Codeplug();
importCsv(old, [{name: 'Channels.csv', text: 'Channel Number,Channel Name,Channel Type,Rx Frequency,DG-ID\n1,A,YSF,439.0,0'}],
    {replace: true, newChannel: (n) => Codeplug.newChannel(n)});
assert.equal(old.channels[0].ysfVw, false);

console.log('YSF voice: ok');

// CSV import (js/codeplug/csv.js): a DCS code the radio can't send (D457, D024, D777 ...: not among its 104) is not
// set: the channel imports with no tone in that column, and a warning names the line, the column and the code (the
// bug: such a code imported silently and sent as nothing). A file an older CPS exported with one still imports.
import assert from 'node:assert/strict';
import {Codeplug} from '../../../js/codeplug/codeplug.js';
import {exportCsv, importCsv} from '../../../js/codeplug/csv.js';

const newChannel = (n) => Codeplug.newChannel(n);
const csv = (name, lines) => ({name, text: lines.join('\n')});
const run = (files, cp = new Codeplug()) => ({cp, report: importCsv(cp, files, {replace: true, newChannel})});
const tones = (rx, tx) => run([csv('Channels.csv', ['Channel Number,Channel Name,Rx Frequency,RX Tone,TX Tone',
    `1,X,146.52,${rx},${tx}`])]);

// the radio's codes in both polarities, the 21 added with OpenDMR #378 among them, D345 read as D346 (#206): no warning
for (const [rx, tx, want] of [['D023N', 'D023I', ['D023N', 'D023I']], ['D455N', 'D036I', ['D455N', 'D036I']],
    ['', 'D345N', ['', 'D346N']]]) {
    const {cp, report} = tones(rx, tx);
    assert.deepEqual([cp.channels[0].rxTone, cp.channels[0].txTone], want);
    assert.deepEqual([report.errors, report.warnings], [[], []]);
}

// the others: no tone in that column, the other column kept, one warning naming the column and the code
for (const [rx, tx, want, warning] of [
    ['D457N', '', ['', ''], 'Channels.csv line 2: RX Tone "D457N" is not one of the 104 DCS codes: none set'],
    ['', 'D024N', ['', ''], 'Channels.csv line 2: TX Tone "D024N" is not one of the 104 DCS codes: none set'],
    ['88.5', 'D777I', ['88.5', ''], 'Channels.csv line 2: TX Tone "D777I" is not one of the 104 DCS codes: none set'],
]) {
    const {cp, report} = tones(rx, tx);
    assert.deepEqual(report.errors, [], `${rx || tx}: imported`);
    assert.deepEqual([cp.channels[0].rxTone, cp.channels[0].txTone], want);
    assert.deepEqual(report.warnings, [warning]);
}

// a codeplug holding D457N (an older CPS's import let it in): its own export imports back, the tone cleared
const old = new Codeplug();
old.channels = [{...Codeplug.newChannel(1), name: 'Old', rxTone: 'D457N', txTone: '88.5'}];
const {cp, report} = run(exportCsv(old));
assert.deepEqual(report.errors, []);
assert.equal(report.warnings.length, 1);
assert.match(report.warnings[0], /RX Tone "D457N" is not one of the 104 DCS codes: none set/);
assert.deepEqual([cp.channels[0].name, cp.channels[0].rxTone, cp.channels[0].txTone], ['Old', '', '88.5']);

console.log('CSV DCS: ok');

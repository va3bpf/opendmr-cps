// NXDN IDs in the ID database (OpenDMR #401): RadioID's nxdn.csv has the columns of user.csv. Its entries (marked nxdn)
// keep the IDs 1 - 65535, the DMR list's 7 digits only, and both go into one database, the NXDN ones below the DMR ones
// (the firmware looks an NXDN caller up among them only).
import assert from 'node:assert/strict';
import {parseCsv} from '../../../js/codeplug/dmrids.js';
import {NXDN_LAST, build, records} from '../../../js/codeplug/oddb.js';

const HEAD = 'RADIO_ID,CALLSIGN,FIRST_NAME,LAST_NAME,CITY,STATE,COUNTRY\n';
const nxdn = parseCsv(HEAD +
    '2,W2FLY,Harry,,Mullica Hill,New Jersey,United States\n' +
    '5,PP5DI,Fabio,,Sao Jose,Santa Catarina,Brazil\n' +
    '65535,K1ABC,Al,,Boston,Massachusetts,United States\n').map((e) => ({...e, nxdn: true}));
const dmr = parseCsv(HEAD +
    '5,XX1XX,Bad,,,,United States\n' +
    '3021234,VA3XYZ,Bob,,Toronto,Ontario,Canada\n');

const rows = records([...nxdn, ...dmr]);
assert.deepEqual(rows.map((r) => r[0]), [2, 5, 65535, 3021234]);
assert.equal(rows[1][1], 'PP5DI'); // the NXDN entry: a DMR list's 5 is not a DMR ID
assert.deepEqual(records([dmr[0]]), []);
assert.deepEqual(records([{id: NXDN_LAST + 1, callsign: 'K1ABC', nxdn: true}]), []);

const db = build(rows);
assert.equal(db.records, 4);
assert.equal(db.countries, 3);

console.log('NXDN IDs: ok');

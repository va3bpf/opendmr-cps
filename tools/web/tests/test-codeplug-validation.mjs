// The review before a write (js/codeplug/validate.js): what isn't there, frequencies the radio can't use; a channel
// that never transmits (Rx only, a P25 control channel, AM / USB / LSB) not checked for its Tx frequency. Adapted from #40 (mvisions).
import assert from 'node:assert/strict';
import {validateCodeplug} from '../../../js/codeplug/validate.js';

const channel = (overrides = {}) => ({
    number: 1, name: 'Control', mode: 'P25', rx: 450012500, tx: 450012500, nac: 0x293, rxOnly: false, p25Trunk: false,
    contact: 1, ...overrides,
});
const contacts = [{index: 1, name: 'Police', id: 101}];

const valid = validateCodeplug({
    channels: [channel()], contacts, zones: [{name: 'P25', channels: [1]}], rxGroups: [{number: 1, name: 'P25', contacts: [1]}],
});
assert.deepEqual([valid.errors.length, valid.warnings.length], [0, 0], 'a valid codeplug');

const bad = validateCodeplug({
    channels: [channel({nac: 0x1000, contact: 99})], contacts: [],
    zones: [{name: 'P25', channels: [2]}], rxGroups: [{number: 1, name: 'P25', contacts: [99]}],
});
assert.deepEqual(bad.errors.map((x) => x.key).sort(), ['checkMissingContact', 'checkNac']);
assert.deepEqual(bad.warnings.map((x) => x.key), ['checkZoneChannel', 'checkGroupContact']);

const outOfBand = 700000000;
const tx = (ch) => validateCodeplug({channels: [ch], contacts}).warnings.map((x) => x.key);
assert.deepEqual(tx(channel({tx: outOfBand})), ['checkTxFrequency'], 'a channel that transmits: its Tx checked');
assert.deepEqual(tx(channel({tx: outOfBand, rxOnly: true})), [], 'Rx only: no Tx check');
assert.deepEqual(tx(channel({tx: outOfBand, p25Trunk: true})), [], 'a P25 control channel: no Tx check');
assert.deepEqual(tx(channel({mode: 'DMR', tx: outOfBand, p25Trunk: true})), ['checkTxFrequency'],
    'the trunk flag counts on P25 channels only');

// The receive-only bands (16 - 137, 180 - 200, 520 - 628 MHz, #629): fine to receive, the Tx checked as transmit bands
const cb = 27185000;
assert.deepEqual(tx(channel({mode: 'FM', rx: cb, tx: cb})), ['checkTxFrequency'], 'FM on 27 MHz: Tx not in a TX band');
assert.deepEqual(tx(channel({mode: 'FM', rx: cb, tx: cb, rxOnly: true})), [], '27 MHz Rx only');
assert.deepEqual(tx(channel({mode: 'AM', rx: 118100000, tx: 118100000})), [], 'AM never transmits');
assert.deepEqual(validateCodeplug({channels: [channel({mode: 'FM', rx: 600000000, tx: 145500000})], contacts}).errors, [],
    '600 MHz received');

const rx = validateCodeplug({channels: [channel({rx: outOfBand, rxOnly: true})], contacts});
assert.deepEqual(rx.errors.map((x) => x.key), ['checkRxFrequency'], 'the Rx frequency always checked');

console.log('codeplug validation: ok');

// Before a write (ui/radio.js writeRadio()): what the codeplug refers to that is not there, and frequencies the
// radio can't use; shown for a review, the write can go on anyway. Errors: the radio can't receive on the channel
// or its contact is gone; warnings: the rest. A channel that never transmits (Rx only, a P25 control channel) isn't
// checked for its Tx frequency. From the idea and the code of #40 (mvisions).
import {frequencyCanTransmit, frequencyValid} from './codeplug.js';

function issue(key, params) {
    return {key, params};
}

function channelName(ch) {
    return ch.name || `#${ch.number}`;
}

function neverTransmits(ch) { // AM, USB and LSB: the RF chip transmits FM only; TETRA: receive only
    return ch.rxOnly || ((ch.mode === 'P25') && ch.p25Trunk) || ['AM', 'USB', 'LSB', 'TETRA'].includes(ch.mode);
}

export function validateCodeplug(cp) {
    const errors = [];
    const warnings = [];
    const contacts = new Set((cp.contacts ?? []).map((c) => c.index));
    const channels = cp.channels ?? [];

    for (const ch of channels) {
        const name = channelName(ch);
        if (!frequencyValid(ch.rx)) {
            errors.push(issue('checkRxFrequency', {name}));
        }
        if (!neverTransmits(ch) && !frequencyCanTransmit(ch.tx)) {
            warnings.push(issue('checkTxFrequency', {name}));
        }
        if (['DMR', 'P25', 'NXDN'].includes(ch.mode) && ch.contact && !contacts.has(ch.contact)) {
            errors.push(issue('checkMissingContact', {name}));
        }
        if ((ch.mode === 'P25') && (!Number.isInteger(ch.nac) || (ch.nac < 0) || (ch.nac > 0xFFF))) {
            errors.push(issue('checkNac', {name}));
        }
    }

    for (const vfo of cp.vfos ?? []) { // the VFOs transmit to their contact too
        if (['DMR', 'P25', 'NXDN'].includes(vfo.mode) && vfo.contact && !contacts.has(vfo.contact)) {
            errors.push(issue('checkMissingContact', {name: `VFO ${'AB'[vfo.vfo] ?? ''}`.trim()}));
        }
    }

    const channelNumbers = new Set(channels.map((ch) => ch.number));
    for (const zone of cp.zones ?? []) {
        for (const number of zone.channels) {
            if (!channelNumbers.has(number)) {
                warnings.push(issue('checkZoneChannel', {name: zone.name || `#${zone.number}`, number}));
            }
        }
    }
    for (const group of cp.rxGroups ?? []) {
        for (const index of group.contacts) {
            if (!contacts.has(index)) {
                warnings.push(issue('checkGroupContact', {name: group.name || `#${group.number}`, number: index}));
            }
        }
    }
    return {errors, warnings};
}

// The issues as lines of text, the errors first
export function validationLines(report, t) {
    return [...report.errors, ...report.warnings].map(({key, params}) => Object.entries(params)
        .reduce((text, [name, value]) => text.replaceAll(`{${name}}`, () => String(value)), t(key)));
}

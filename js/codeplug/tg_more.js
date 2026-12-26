// TG list places 33 .. 64 (OpenDMR #525, src/services/codeplug.c, custom data block "DT" 16): version 1, 3 reserved,
// then 32 contact numbers (u16 little endian) for each of the 76 lists, 0 after the last one. The radio reads them
// only after a list's record is full (32), so a list of 32 or fewer leaves its places 0.
import {u16, setU16} from './bytes.js';
import * as L from './layout.js';

export const TYPE = 0x44540010;
export const MORE = 32;
export const MAX = L.RX_GROUP_CONTACTS + MORE; // contacts a list holds
export const LENGTH = 4 + (L.RX_GROUPS_MAX * MORE * 2);
const VERSION = 1;

// The extra contact numbers of list number (1 ..) from the block's bytes; [] when none or another version
export function readMore(b, number) {
    const out = [];
    if (!b || b.length !== LENGTH || b[0] !== VERSION) {
        return out;
    }
    const at = 4 + ((number - 1) * MORE * 2);
    for (let j = 0; j < MORE; j++) {
        const c = u16(b, at + (2 * j));
        if (c === 0 || c === 0xFFFF) {
            break;
        }
        out.push(c);
    }
    return out;
}

// The block for the lists [{number, contacts}]: contacts 33 .. 64 of each
export function writeMore(groups) {
    const b = new Uint8Array(LENGTH);
    b[0] = VERSION;
    for (const g of groups) {
        const at = 4 + ((g.number - 1) * MORE * 2);
        g.contacts.slice(L.RX_GROUP_CONTACTS, MAX).forEach((c, j) => setU16(b, at + (2 * j), c));
    }
    return b;
}

// What the block holds, to tell a change ('' with no list over 32)
export function signature(groups) {
    return JSON.stringify(groups.filter((g) => g.contacts.length > L.RX_GROUP_CONTACTS)
        .map((g) => [g.number, g.contacts.slice(L.RX_GROUP_CONTACTS, MAX)]));
}

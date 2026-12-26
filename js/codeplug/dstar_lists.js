// D-STAR's lists (OpenDMR src/services/dstar_lists.h, custom data blocks "DT" 14 and 15): each version 1, 3 reserved,
// then fixed entries, text ASCII space padded.
// - Repeaters (OpenDMR #592): 32 of (callsign 8, module 1, 3 reserved). A channel chooses one by its number (1 ..) in
//   bits 1 - 6 of byte 44 (codeplug.h codeplug_dstar_repeater()); 0 there is the D-STAR settings' repeater. An entry
//   keeps its place, so the channels choosing it don't change when another is removed.
// - Contacts (OpenDMR #524): 64 of (name 16, YOUR 8), packed from the first; picked as YOUR on the radio (#).

export const REPEATERS_TYPE = 0x4454000E;
export const REPEATERS_MAX = 32;
export const REPEATERS_LENGTH = 4 + (REPEATERS_MAX * 12);
export const CONTACTS_TYPE = 0x4454000F;
export const CONTACTS_MAX = 64;
export const CONTACTS_LENGTH = 4 + (CONTACTS_MAX * 24);
const VERSION = 1;

function text(b, from, n) {
    let s = '';
    for (let i = 0; i < n; i++) {
        const c = b[from + i];
        s += (c >= 0x20 && c < 0x7F) ? String.fromCharCode(c) : ' ';
    }
    return s.replace(/ +$/, '');
}

function put(b, from, n, s) {
    for (let i = 0; i < n; i++) {
        const c = i < s.length ? s.charCodeAt(i) : 0x20;
        b[from + i] = (c >= 0x20 && c < 0x7F) ? c : 0x20;
    }
}

// [{call, module}] x REPEATERS_MAX ('' for an empty place); no block or another version: all empty
export function readRepeaters(b) {
    const list = Array.from({length: REPEATERS_MAX}, () => ({call: '', module: ''}));
    if (!b || b.length !== REPEATERS_LENGTH || b[0] !== VERSION) {
        return list;
    }
    for (let i = 0; i < REPEATERS_MAX; i++) {
        const at = 4 + (i * 12);
        const m = String.fromCharCode(b[at + 8]);
        list[i] = {call: text(b, at, 8).trim(), module: /[A-Z]/.test(m) ? m : ''};
    }
    return list;
}

export function writeRepeaters(list) {
    const b = new Uint8Array(REPEATERS_LENGTH);
    b[0] = VERSION;
    for (let i = 0; i < REPEATERS_MAX; i++) {
        const r = list[i] || {call: '', module: ''};
        const at = 4 + (i * 12);
        put(b, at, 8, (r.call || '').toUpperCase());
        b[at + 8] = /^[A-Z]$/.test(r.module || '') ? r.module.charCodeAt(0) : 0x20;
    }
    return b;
}

// A repeater usable by a channel: a callsign and a module (the radio's dstar_repeater_get())
export function repeaterUsable(r) {
    return !!(r && r.call && r.module);
}

// [{name, your}] (only the filled ones, in order); no block or another version: none
export function readContacts(b) {
    const list = [];
    if (!b || b.length !== CONTACTS_LENGTH || b[0] !== VERSION) {
        return list;
    }
    for (let i = 0; i < CONTACTS_MAX; i++) {
        const at = 4 + (i * 24);
        const your = text(b, at + 16, 8);
        if (!your.trim()) {
            break; // the radio stops at the first empty one too
        }
        list.push({name: text(b, at, 16), your});
    }
    return list;
}

// Packed from the first: one without a YOUR is left out (it would end the list on the radio)
export function writeContacts(list) {
    const b = new Uint8Array(CONTACTS_LENGTH);
    b[0] = VERSION;
    list.filter((c) => (c.your || '').trim()).slice(0, CONTACTS_MAX).forEach((c, i) => {
        const at = 4 + (i * 24);
        put(b, at, 16, c.name || '');
        put(b, at + 16, 8, (c.your || '').toUpperCase());
    });
    return b;
}

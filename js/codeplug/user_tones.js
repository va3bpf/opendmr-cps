// The user's tones (OpenDMR #364, src/services/sound.h SOUND_USER_TONE_x, custom data block "DT" 13, 260 bytes):
// version 1, 3 reserved, then 4 slots (boot, talk permit, low battery, reserved) of 16 notes, each (Hz, ms) little
// endian 16 bits; a 0 ms note ends a slot, an empty slot is the radio's built-in tone (talk permit: none).

export const BLOCK_TYPE = 0x4454000D;
export const BLOCK_LENGTH = 260;
export const SLOTS = ['boot', 'talkPermit', 'lowBattery'];
export const NOTES_MAX = 16;
export const HZ_MAX = 3500; // the radio's beeps run at 8 kHz
export const MS_MAX = 5000;
const VERSION = 1;

// Ready-made tones to start from
export const PRESETS = {
    boot: [[523, 120], [659, 120], [784, 120], [1047, 240]],
    talkPermit: [[1800, 70], [0, 30], [1800, 70]],
    lowBattery: [[880, 150], [0, 80], [660, 150], [0, 80], [440, 300]],
};

export function empty() {
    return {boot: [], talkPermit: [], lowBattery: []};
}

// The block -> {boot, talkPermit, lowBattery}: lists of [hz, ms]; none or another version: all empty
export function read(b) {
    const tones = empty();
    if (!b || b.length !== BLOCK_LENGTH || b[0] !== VERSION) {
        return tones;
    }
    SLOTS.forEach((slot, s) => {
        for (let i = 0; i < NOTES_MAX; i++) {
            const at = 4 + (((s * NOTES_MAX) + i) * 4);
            const hz = b[at] | (b[at + 1] << 8);
            const ms = b[at + 2] | (b[at + 3] << 8);
            if (ms === 0) {
                break;
            }
            tones[slot].push([hz, ms]);
        }
    });
    return tones;
}

export function write(tones) {
    const b = new Uint8Array(BLOCK_LENGTH);
    b[0] = VERSION;
    SLOTS.forEach((slot, s) => {
        (tones[slot] || []).slice(0, NOTES_MAX).forEach(([hz, ms], i) => {
            const at = 4 + (((s * NOTES_MAX) + i) * 4);
            b[at] = hz & 0xFF;
            b[at + 1] = hz >> 8;
            b[at + 2] = ms & 0xFF;
            b[at + 3] = ms >> 8;
        });
    });
    return b;
}

export function isEmpty(tones) {
    return SLOTS.every((slot) => !(tones[slot] || []).length);
}

// "1800/70, 0/30, 1800/70" <-> [[1800, 70], [0, 30], [1800, 70]]; 0 Hz is a pause
export function format(notes) {
    return notes.map(([hz, ms]) => `${hz}/${ms}`).join(', ');
}

// The notes of a text, or null when it isn't one (empty text: [])
export function parse(text) {
    const parts = text.split(/[,;\s]+/).filter((p) => p !== '');
    if (parts.length > NOTES_MAX) {
        return null;
    }
    const notes = [];
    for (const p of parts) {
        const m = /^(\d+)\/(\d+)$/.exec(p);
        if (!m) {
            return null;
        }
        const hz = Number(m[1]);
        const ms = Number(m[2]);
        if (hz > HZ_MAX || (hz !== 0 && hz < 100) || ms < 10 || ms > MS_MAX) {
            return null;
        }
        notes.push([hz, ms]);
    }
    return notes;
}

// Heard in the browser as the radio plays it (square-ish beep: a sine is close enough)
let audio = null;
export function play(notes) {
    if (!notes.length) {
        return;
    }
    audio = audio || new AudioContext();
    let at = audio.currentTime + 0.05;
    for (const [hz, ms] of notes) {
        if (hz > 0) {
            const osc = audio.createOscillator();
            const gain = audio.createGain();
            osc.frequency.value = hz;
            gain.gain.setValueAtTime(0.2, at);
            gain.gain.setValueAtTime(0, at + (ms / 1000));
            osc.connect(gain).connect(audio.destination);
            osc.start(at);
            osc.stop(at + (ms / 1000));
        }
        at += ms / 1000;
    }
}

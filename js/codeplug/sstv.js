// SSTV images in the radio's flash window (OpenDMR #662, src/services/sstv_store.h): two slots of 1 MB, the image
// received last at 0x300000 and the image to send at 0x400000. A slot (little endian):
//   +0      "SSTV", version 1, the mode's VIS code, 2 reserved; cols, lines, frames, record (u16 each); the time (u32,
//           seconds since 1970, 0: not known); the frequency (u32, 10 Hz); the tone's offset (i16, Hz)
//   +256    a byte a frame: 0x00 there, 0xFF not
//   +1024   the end: 0x00 complete, 0x0F ended early, 0xFF still coming (or cut by a power off)
//   +4096   the frames' records: each colour scan of the frame at the mode's width, one byte a pixel (0 black, 255
//           white), in the order sent (src/services/sstv_modes.c)

export const SLOT_RX = 0x300000;
export const SLOT_TX = 0x400000;
export const SLOT_SIZE = 0x100000;
const MARKS = 256;
const END_MARK = 1024;
const DATA = 4096;
const HEAD = 64;
export const SECTOR = 4096;

// The firmware's order (sstv_modes.h). family: how the scans make colours; frameMs: sync to sync (a PD frame is two
// lines); leadMs: before frame 0 (Scottie's starting sync)
const robot = (name, vis, frameMs) => ({name, vis, family: name.toLowerCase(), cols: 320, lines: 240, aspect: 320, frameMs});
const pd = (name, vis, cols, lines, scanMs) => ({name, vis, family: 'pd', cols, lines, aspect: cols, frameMs: 22.08 + (4 * scanMs)});
const martin = (name, vis, cols, scanMs) => ({name, vis, family: 'gbr', cols, lines: 256, aspect: 320, frameMs: 4.862 + (4 * 0.572) + (3 * scanMs)});
const scottie = (name, vis, cols, scanMs) => ({name, vis, family: 'gbr', cols, lines: 256, aspect: 320, frameMs: 13.5 + (3 * scanMs), leadMs: 9});

export const MODES = [
    robot('Robot36', 8, 150),
    robot('Robot72', 12, 300),
    pd('PD50', 93, 320, 256, 91.52),
    pd('PD90', 99, 320, 256, 170.24),
    pd('PD120', 95, 640, 496, 121.6),
    pd('PD160', 98, 512, 400, 195.584),
    pd('PD180', 96, 640, 496, 183.04),
    pd('PD240', 97, 640, 496, 244.48),
    pd('PD290', 94, 800, 616, 228.8),
    martin('M1', 44, 320, 146.432),
    martin('M2', 40, 160, 73.216),
    scottie('S1', 60, 320, 138.24),
    scottie('S2', 56, 160, 88.064),
    scottie('SDX', 76, 320, 345.6),
];

export const modeOfVis = (vis) => MODES.find((m) => m.vis === vis) ?? null;
export const linesFrame = (m) => (m.family === 'pd') ? 2 : 1;
export const frames = (m) => m.lines / linesFrame(m);
// The scans' widths and a record's bytes
export function widths(m) {
    switch (m.family) {
        case 'robot36': return [m.cols, m.cols / 2];
        case 'robot72': return [m.cols, m.cols / 2, m.cols / 2];
        case 'pd': return [m.cols, m.cols, m.cols, m.cols];
        default: return [m.cols, m.cols, m.cols];
    }
}
export const recordBytes = (m) => widths(m).reduce((a, b) => a + b, 0);
// The time on the air, header included (sstv_modes.c sstv_image_us())
export const seconds = (m) => 0.91 + (((m.leadMs ?? 0) + (frames(m) * m.frameMs)) / 1000);
// The slot's bytes, whole sectors
export const slotBytes = (m) => Math.ceil((DATA + (frames(m) * recordBytes(m))) / SECTOR) * SECTOR;

const clamp = (v) => (v < 0) ? 0 : ((v > 255) ? 255 : Math.round(v));

// RGB (0 - 255) to Y, R-Y, B-Y as the Robot and PD modes send them (ITU-R BT.601: Y 16 - 235, C 16 - 240)
function ycc(r, g, b) {
    return [16 + (((65.738 * r) + (129.057 * g) + (25.064 * b)) / 256),
        128 + (((112.439 * r) - (94.154 * g) - (18.285 * b)) / 256),
        128 + (((-37.945 * r) - (74.494 * g) + (112.439 * b)) / 256)];
}

function rgbOf(y, cr, cb) {
    const yy = (y - 16) * 255 / 219;
    const r = (cr - 128) * 255 / 224;
    const b = (cb - 128) * 255 / 224;
    return [clamp(yy + (1.402 * r)), clamp(yy - (0.344136 * b) - (0.714136 * r)), clamp(yy + (1.772 * b))];
}

// The image (RGBA, the mode's cols x lines) to the records, frames x record bytes
export function encode(m, rgba) {
    const {cols, lines} = m;
    const n = cols * lines;
    const Y = new Float32Array(n);
    const R = new Float32Array(n); // R-Y
    const B = new Float32Array(n); // B-Y
    for (let i = 0; i < n; i++) {
        [Y[i], R[i], B[i]] = ycc(rgba[4 * i], rgba[(4 * i) + 1], rgba[(4 * i) + 2]);
    }
    const rec = recordBytes(m);
    const out = new Uint8Array(frames(m) * rec);
    let o = 0;
    const put = (fn, count) => {
        for (let x = 0; x < count; x++) {
            out[o++] = clamp(fn(x));
        }
    };
    const at = (y, x) => (y * cols) + x;
    const half = (A, y, x) => (A[at(y, 2 * x)] + A[at(y, (2 * x) + 1)]) / 2;
    for (let y = 0; y < lines; y += linesFrame(m)) {
        switch (m.family) {
            case 'robot36': { // the colour difference of the line pair: R-Y on even lines, B-Y on odd ones
                const p = y - (y % 2);
                const C = (y % 2) ? B : R;
                put((x) => Y[at(y, x)], cols);
                put((x) => (half(C, p, x) + half(C, p + 1, x)) / 2, cols / 2);
                break;
            }
            case 'robot72':
                put((x) => Y[at(y, x)], cols);
                put((x) => half(R, y, x), cols / 2);
                put((x) => half(B, y, x), cols / 2);
                break;
            case 'pd':
                put((x) => Y[at(y, x)], cols);
                put((x) => (R[at(y, x)] + R[at(y + 1, x)]) / 2, cols);
                put((x) => (B[at(y, x)] + B[at(y + 1, x)]) / 2, cols);
                put((x) => Y[at(y + 1, x)], cols);
                break;
            default: // G, B, R
                put((x) => rgba[(4 * at(y, x)) + 1], cols);
                put((x) => rgba[(4 * at(y, x)) + 2], cols);
                put((x) => rgba[4 * at(y, x)], cols);
        }
    }
    return out;
}

// The records back to RGBA at the mode's cols x lines (sstv_modes.c sstv_line_rgb()); have[k]: frame k there (the
// others black)
export function decode(m, data, have) {
    const {cols, lines} = m;
    const rec = recordBytes(m);
    const out = new Uint8ClampedArray(cols * lines * 4);
    const set = (y, x, [r, g, b]) => {
        const i = 4 * ((y * cols) + x);
        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
    };
    for (let i = 3; i < out.length; i += 4) {
        out[i] = 255;
    }
    const n = frames(m);
    for (let k = 0; k < n; k++) {
        if (!have[k]) {
            continue;
        }
        const r = data.subarray(k * rec, (k + 1) * rec);
        for (let x = 0; x < cols; x++) {
            const h = x >> 1;
            switch (m.family) {
                case 'robot36': {
                    const pair = k ^ 1;
                    const c = r[cols + h];
                    const o = (pair < n && have[pair]) ? data[(pair * rec) + cols + h] : 128;
                    set(k, x, (k % 2) ? rgbOf(r[x], o, c) : rgbOf(r[x], c, o));
                    break;
                }
                case 'robot72':
                    set(k, x, rgbOf(r[x], r[cols + h], r[cols + (cols / 2) + h]));
                    break;
                case 'pd':
                    set(2 * k, x, rgbOf(r[x], r[cols + x], r[(2 * cols) + x]));
                    set((2 * k) + 1, x, rgbOf(r[(3 * cols) + x], r[cols + x], r[(2 * cols) + x]));
                    break;
                default:
                    set(k, x, [r[(2 * cols) + x], r[x], r[cols + x]]);
            }
        }
    }
    return out;
}

// The slot's bytes for an image: header, every frame marked, complete, the records; time: seconds since 1970
export function buildSlot(m, records, time) {
    const out = new Uint8Array(slotBytes(m)).fill(0xFF);
    const v = new DataView(out.buffer);
    out.set([0x53, 0x53, 0x54, 0x56, 1, m.vis, 0, 0]);
    v.setUint16(8, m.cols, true);
    v.setUint16(10, m.lines, true);
    v.setUint16(12, frames(m), true);
    v.setUint16(14, recordBytes(m), true);
    v.setUint32(16, time >>> 0, true);
    v.setUint32(20, 0, true);
    v.setInt16(24, 0, true);
    out.fill(0, HEAD, MARKS); // the rest of the header reserved
    out.fill(0, MARKS, MARKS + frames(m));
    out[END_MARK] = 0;
    out.set(records, DATA);
    return out;
}

// A slot's first sector (header, marks, end): {mode, frames, written, have, end, time, freq (Hz), offset}; null: no
// image of ours there
export function parseHead(sector) {
    const v = new DataView(sector.buffer, sector.byteOffset, sector.byteLength);
    if (sector[0] !== 0x53 || sector[1] !== 0x53 || sector[2] !== 0x54 || sector[3] !== 0x56 || sector[4] !== 1) {
        return null;
    }
    const mode = modeOfVis(sector[5]);
    if (!mode || v.getUint16(8, true) !== mode.cols || v.getUint16(10, true) !== mode.lines ||
        v.getUint16(12, true) !== frames(mode) || v.getUint16(14, true) !== recordBytes(mode)) {
        return null;
    }
    const n = frames(mode);
    const have = [...sector.subarray(MARKS, MARKS + n)].map((b) => b === 0);
    return {mode, frames: n, written: have.filter((h) => h).length, have, end: sector[END_MARK],
        time: v.getUint32(16, true), freq: v.getUint32(20, true) * 10, offset: v.getInt16(24, true)};
}

export const dataAt = (slot) => slot + DATA;
export const END_COMPLETE = 0x00;
export const END_EARLY = 0x0F;

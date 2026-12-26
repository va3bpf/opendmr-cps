// Firmware update over the running firmware, as tools/debug/fw_update.py: 'D' 'U' "UPD!" makes the firmware stop and
// hand its RAM to the update program (tools/debug/updater/updater.bin of the chosen OpenDMR release, assets.js), which
// this drives to write the program flash's firmware area [0xC000, 0x100000), and opendmr_data.bin to the data flash at
// 0x200000 (an address with DATA_FLAG). The bootloader below stays as it is: the upgrade mode
// (PTT + SK1) still works whatever happens here. Where the cable loses or damages requests at the speed chosen (its short
// handshake went through), the update goes on slower, down to 115200 (OpenDMR #267).
//
//   'H'                          -> "UPD1" (also once at the start)
//   'C' addr(4)                  -> 'C' crc32(4) of the 4 KB sector at addr (DATA_FLAG | addr: the data flash's)
//   'W' addr(4) data(4096) crc32(4) -> 'K', or 'E' error(1)
//   'P' done(2) total(2)         -> 'P', the radio's progress bar
//   'S' divisor(2)               -> 'S', then the UART at 84 MHz / 16 / divisor ('H' and 'Y' confirm, 0.4 s)
//   'B'                          -> 'B', then the radio restarts into the new firmware
// The loader (src/services/serial_update.c) answers "DU", then "UPL1" + area(4) + size(4).

import {RawPort} from './serial.js';
import {updaterImage} from './assets.js';
import {Screen, GREEN, RED} from './screen.js';
import {crc32} from '../codeplug/oddb.js';
import {RadioLink, radioBaud} from './link.js';

const UART_CLOCK = 84000000 / 16;   // the radio's UART: baud = UART_CLOCK / divisor
const FAST_DIVISORS = [7, 14, 21];  // 750000, 375000, 250000 baud
const BASE_DIVISOR = 46;            // 115200 baud on the PC (the radio: UART_CLOCK / 46), where every cable works
const SLOWER_DIVISORS = [...FAST_DIVISORS, BASE_DIVISOR]; // the steps down after sectors failed (#267)
const PROBE_DIVISORS = [7, 14, 16, 21];
const SWITCH_SETTLE_MS = 50;
const DROP_MS = 3500;               // quiet before a step down: garbage taken for the start of a request (a 'W'
                                    // waiting for its 4 KB) is dropped after about 2 s without a byte (BYTE_POLLS)
const UPDATER_AREA = 0x44400;       // tools/debug/updater/updater.ld
const SECTOR = 4096;
const FLASH_BASE = 0xC000;          // the firmware area of the program flash
const FLASH_END = 0x100000;         // the end of the 1 MB program flash (OpenDMR 0.8.1 and later)
const DATA_FLAG = 0x80000000;       // an address in the data flash (tools/debug/updater/updater.c)
const DATA_BASE = 0x200000;         // the firmware data area of the data flash (OpenDMR src/services/fwdata.h)
const DATA_END = 0x280000;
const DATA_MAGIC = 'ODMRDAT1';      // the start of opendmr_data.bin
export const LOADER_MARKER = 'DM32-SERIAL-UPDATE-LOADER-1'; // src/services/serial_update.c, in the image

const ERRORS = {
    1: 'the sector came in damaged',
    2: 'address outside the firmware area',
    3: 'read back different',
    4: 'the flash stayed busy',
    5: 'the request was cut short',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const divisorBaud = (divisor) => (divisor === BASE_DIVISOR) ? 115200 : Math.round(UART_CLOCK / divisor);

// A request lost or damaged on the cable (not a refusal of the radio): asked again at a slower speed
class LinkError extends Error {}

// An opendmr.bin prepared for writing: the BFUV32 header off, the loader marker checked, the last sector filled
export function prepareImage(bytes) {
    let image = bytes;
    if (image.length >= 9 && String.fromCharCode(...image.subarray(0, 9)) === 'BFUV32-V2') {
        image = image.subarray(0x100);
    }
    // the marker is wherever the linker put it (0x489F8 in 0.6.1): the whole image is looked at, as fw_update.py does
    if (findBytes(image, new TextEncoder().encode(LOADER_MARKER)) < 0) {
        throw new Error('not an OpenDMR firmware with the cable update loader: not written');
    }
    if (FLASH_BASE + image.length > FLASH_END) {
        throw new Error(`too big for the firmware area: ${image.length} bytes`);
    }
    const padded = new Uint8Array(Math.ceil(image.length / SECTOR) * SECTOR).fill(0xFF);
    padded.set(image);
    return padded;
}

// An opendmr_data.bin prepared for writing: its magic checked, the last sector filled
export function prepareData(bytes) {
    if (bytes.length < 64 || String.fromCharCode(...bytes.subarray(0, 8)) !== DATA_MAGIC) {
        throw new Error('not an OpenDMR firmware data file (opendmr_data.bin): not written');
    }
    if (DATA_BASE + bytes.length > DATA_END) {
        throw new Error(`too big for the firmware data area: ${bytes.length} bytes`);
    }
    const padded = new Uint8Array(Math.ceil(bytes.length / SECTOR) * SECTOR).fill(0xFF);
    padded.set(bytes);
    return padded;
}

// An opendmr_data.bin: the magic at its start
export function isDataFile(bytes) {
    return bytes.length >= 8 && String.fromCharCode(...bytes.subarray(0, 8)) === DATA_MAGIC;
}

const addressText = (address) => (address & DATA_FLAG) ? `data 0x${(address & ~DATA_FLAG).toString(16)}`
    : `0x${address.toString(16)}`;

export class Updater {
    constructor(port = null) {
        this.s = new RawPort();
        this.port = port;
        this.screen = null;
    }

    async open() {
        await this.s.open(this.port, 115200);
    }

    async close() {
        await this.s.close();
    }

    // The radio into the update program: through the firmware's loader, or already there (a run cut short)
    async start() {
        this.s.clear();
        await this.s.write(new TextEncoder().encode('DUUPD!'));
        let data = await this.s.until(new TextEncoder().encode('DU'), 3000);
        if (data) {
            const refused = await this.s.after(data, new TextEncoder().encode('DU'), 1, 1000);
            if (refused && refused[0] === 0) {
                throw new Error('the radio refused: transmitting');
            }
        }
        let area = data ? await this.s.after(data, new TextEncoder().encode('UPL1'), 8) : null;
        if (!area) {
            data = await this.probe();
            if (!data) {
                throw new Error('no answer: is the radio on, with this firmware, and the cable in?');
            }
            const already = await this.s.after(data, new TextEncoder().encode('UP'), 2, 1000);
            if (already && already[0] === 0x44 && already[1] === 0x31) { // "D1"
                return;
            }
            area = await this.s.after(data, new TextEncoder().encode('UPL1'), 8);
        }
        const given = new DataView(area.buffer, area.byteOffset, 8);
        const givenArea = given.getUint32(0);
        const givenSize = given.getUint32(4);
        const image = await updaterImage();
        if (givenArea !== UPDATER_AREA || image.length + SECTOR + 256 > givenSize) {
            throw new Error(`the firmware gives 0x${givenArea.toString(16)} (${givenSize} bytes), the update program ` +
                `needs 0x${UPDATER_AREA.toString(16)} (${image.length + SECTOR + 256})`);
        }
        const head = new Uint8Array(9);
        head[0] = 0x4C; // 'L'
        new DataView(head.buffer).setUint32(1, UPDATER_AREA);
        new DataView(head.buffer).setUint32(5, image.length);
        const crc = new Uint8Array(4);
        new DataView(crc.buffer).setUint32(0, crc32(image));
        await this.s.write(concat(head, image, crc));
        const reply = await this.s.read(1, 3000);
        if (reply[0] !== 0x4B) { // 'K'
            throw new Error('the loader refused the update program');
        }
        const jump = new Uint8Array(5);
        jump[0] = 0x4A; // 'J'
        new DataView(jump.buffer).setUint32(1, UPDATER_AREA);
        await this.s.write(jump);
        const back = await this.s.read(1, 3000);
        if (back[0] !== 0x4A || (await this.s.until(new TextEncoder().encode('UPD1'), 3000)) === null) {
            throw new Error('the update program did not start');
        }
    }

    async probe() {
        const bauds = [115200, ...PROBE_DIVISORS.map((d) => UART_CLOCK / d)];
        for (const baud of bauds) {
            await this.s.setBaud(baud);
            this.s.clear();
            await this.s.write(new Uint8Array([0x48])); // 'H'
            const data = await this.s.until(new TextEncoder().encode('UP'), 700);
            const what = data ? await this.s.after(data, new TextEncoder().encode('UP'), 2, 300) : null;
            if (what && ((what[0] === 0x44) || (what[0] === 0x4C)) && (what[1] === 0x31)) { // "D1", "L1"
                return concat(new TextEncoder().encode('UP'), what);
            }
            if (baud !== bauds[bauds.length - 1]) {
                await sleep(DROP_MS); // an 'H' at a wrong speed is garbage there, maybe the start of a request: dropped
            }
        }
        await this.s.setBaud(115200);
        return null;
    }

    // The fastest speed the cable takes, or the one chosen in the toolbar (RadioLink.speed, as fw_update.py --baud)
    async speedUp() {
        const chosen = (RadioLink.speed === 'auto') ? null : radioBaud(RadioLink.speed);
        const divisors = chosen ? [Math.round(UART_CLOCK / chosen)] : FAST_DIVISORS;
        for (const divisor of divisors) {
            const baud = divisorBaud(divisor);
            if (this.s.baud === baud) {
                return;
            }
            if (this.s.baud > baud && !chosen) { // auto: already faster (a run cut short)
                continue;
            }
            if (await this.trySpeed(divisor)) {
                return;
            }
        }
    }

    // The radio and the PC at that speed: true; false: both back at the old one ('H' and 'Y' did not come through).
    // blind: the old speed garbles the radio's replies (a step down): its 'S' not waited for, the new speed tried anyway
    // ('H' and 'Y' tell whether the radio went there), any reply at the old one taken as the radio there
    async trySpeed(divisor, blind = false) {
        const baud = divisorBaud(divisor);
        const old = this.s.baud;
        this.s.clear();
        const ask = new Uint8Array(3);
        ask[0] = 0x53; // 'S'
        new DataView(ask.buffer).setUint16(1, divisor);
        await this.s.write(ask);
        let reply = null;
        try {
            reply = await this.s.read(1, blind ? 500 : 3000);
        } catch (e) {
            reply = null;
        }
        if ((!reply || reply[0] !== 0x53) && !blind) {
            throw new LinkError('bad reply to S');
        }
        await sleep(20);
        await this.s.setBaud(baud);
        await sleep(SWITCH_SETTLE_MS);
        this.s.clear();
        await this.s.write(new Uint8Array([0x48])); // 'H'
        if (await this.s.until(new TextEncoder().encode('UPD1'), 300)) {
            await this.s.write(new Uint8Array([0x59])); // 'Y'
            if (await this.s.until(new TextEncoder().encode('Y'), 300)) {
                return true;
            }
        }
        await this.s.setBaud(old);
        for (const wait of [500, 2000, 2000]) {
            await sleep(wait);
            this.s.clear();
            await this.s.write(new Uint8Array([0x48]));
            if (blind) {
                await sleep(300);
                if (this.s.length) {
                    return false;
                }
            } else if (await this.s.until(new TextEncoder().encode('UPD1'), 300)) {
                return false;
            }
        }
        throw new LinkError(`lost the radio after trying ${baud} baud`);
    }

    // A step down after requests failed at this speed (the short 'H' / 'Y' of speedUp() came through, 4 KB do not):
    // the new speed in baud, null when already at 115200 or the radio is lost
    async slowDown() {
        for (const divisor of SLOWER_DIVISORS) {
            if (divisorBaud(divisor) >= this.s.baud) {
                continue;
            }
            for (let attempt = 0; attempt < 3; attempt++) {
                await sleep(DROP_MS); // quiet: a request cut short (garbage taken for one) is dropped on the radio's side
                try {
                    if (await this.trySpeed(divisor, true)) {
                        return divisorBaud(divisor);
                    }
                } catch (e) {
                    if (!(e instanceof LinkError)) {
                        throw e;
                    }
                    await sleep(DROP_MS); // not heard at either speed: looked for
                    if ((await this.probe()) && (this.s.baud <= divisorBaud(divisor))) {
                        return this.s.baud; // found there or slower (back at the start's 115200)
                    }
                }
            }
        }
        return null;
    }

    // fn() again at slower speeds while the cable loses or damages its requests; onSlower(baud) at each step
    async slower(fn, onSlower) {
        for (;;) {
            try {
                return await fn();
            } catch (e) {
                const baud = (e instanceof LinkError) ? await this.slowDown() : null;
                if (baud === null) {
                    throw e;
                }
                onSlower?.(baud);
            }
        }
    }

    async sectorCrc(address) {
        const ask = new Uint8Array(5);
        ask[0] = 0x43; // 'C'
        new DataView(ask.buffer).setUint32(1, address);
        for (let attempt = 0; attempt < 4; attempt++) {
            this.s.clear();
            await this.s.write(ask);
            try {
                const reply = await this.s.read(5, 1000);
                if (reply[0] === 0x43) {
                    return new DataView(reply.buffer, reply.byteOffset + 1, 4).getUint32(0);
                }
            } catch (e) {
                // asked again
            }
            await sleep(50);
        }
        throw new LinkError(`no answer to C for ${addressText(address)}`);
    }

    async writeSector(address, data) {
        const want = crc32(data);
        const head = new Uint8Array(5);
        head[0] = 0x57; // 'W'
        new DataView(head.buffer).setUint32(1, address);
        const crc = new Uint8Array(4);
        new DataView(crc.buffer).setUint32(0, want);
        let error = null;
        for (let attempt = 0; attempt < 4; attempt++) {
            this.s.clear();
            await this.s.write(concat(head, data, crc));
            let reply = null;
            try {
                reply = await this.s.read(1, 10000);
            } catch (e) {
                reply = null;
            }
            if (reply && reply[0] === 0x4B) { // 'K'
                return;
            }
            if (reply && reply[0] === 0x45) { // 'E'
                try {
                    error = (await this.s.read(1, 2000))[0];
                } catch (e) {
                    error = 5;
                }
                if (error !== 1 && error !== 5) {
                    throw new Error(`sector ${addressText(address)}: ${ERRORS[error] ?? error}`);
                }
                continue;
            }
            await sleep(50);
            if ((await this.sectorCrc(address)) === want) {
                return;
            }
        }
        throw new LinkError(`sector ${addressText(address)}: ${error ? (ERRORS[error] ?? error) : 'no answer'}`);
    }

    // The radio's progress bar; a lost reply does not matter
    async progress(done, total) {
        const ask = new Uint8Array(5);
        ask[0] = 0x50; // 'P'
        new DataView(ask.buffer).setUint16(1, done);
        new DataView(ask.buffer).setUint16(3, total);
        await this.s.write(ask);
        try {
            await this.s.read(1, 500);
        } catch (e) {
            this.s.clear();
        }
    }

    // The watchdog is kept from resetting the radio again once the new firmware answers
    async restart() {
        await this.s.write(new Uint8Array([0x42])); // 'B'
        try {
            await this.s.read(1, 3000);
        } catch (e) {
            // the radio may reset before answering
        }
        await this.s.setBaud(115200);
        const end = performance.now() + 15000;
        const writes = [[0x14010000, 0x5ADA7200], [0x14010010, 0], [0x14010008, 0xC0000000], [0x14010000, 0]];
        while (performance.now() < end) {
            this.s.clear();
            let ok = true;
            for (const [address, value] of writes) {
                // the firmware's command line (OpenDMR docs/cli.md); a firmware before it: the debug write 'D' 'V'
                const line = new TextEncoder().encode(`mem set 0x${address.toString(16)} 4 0x${value.toString(16)}`);
                await sleep(50);
                this.s.clear(); // the last reply's rest
                await this.s.write(concat(u8(0x44), u8(0x74), u8(line.length >> 8), u8(line.length & 0xFF), line));
                if (await this.s.until(new TextEncoder().encode('Dt'), 300)) {
                    continue;
                }
                await this.s.write(concat(u8(0x44), u8(0x56), u32(address), u8(4), u32(value))); // 'DV'
                if (!(await this.s.until(new TextEncoder().encode('DV'), 300))) {
                    ok = false;
                    break;
                }
            }
            if (ok) {
                return;
            }
            await sleep(200);
        }
        throw new Error('the radio did not come back: power it off and on');
    }

    // The image (and the firmware data, prepareData(), or null) to the radio: the sectors that differ only. The data's
    // first sector, its header, goes last: a run cut short leaves no data that looks whole. progress(done, total) is
    // called per sector, onSlower(baud) when the cable failed at a speed and the update goes on slower
    async writeImage(image, progress, force = false, onSlower = null, data = null) {
        const program = [];
        for (let i = 0; i < image.length; i += SECTOR) {
            program.push([FLASH_BASE + i, image.subarray(i, i + SECTOR)]);
        }
        const dataSectors = [];
        for (let i = 0; data && i < data.length; i += SECTOR) {
            dataSectors.push([(DATA_FLAG | (DATA_BASE + i)) >>> 0, data.subarray(i, i + SECTOR)]);
        }
        const sectors = [...dataSectors.slice(1), ...program, ...dataSectors.slice(0, 1)];
        await this.start();
        await this.speedUp();
        this.screen = new Screen(this.s);
        await this.screen.line('title', 'Updating');
        await this.screen.line('chip', 'Do not power off', RED);
        await this.screen.line('percent', '0%');
        let written = 0;
        let shown = 0;
        for (let n = 0; n < sectors.length; n++) {
            const [address, data] = sectors[n];
            const write = await this.slower(async () => {
                if (force || (await this.sectorCrc(address)) !== crc32(data)) {
                    await this.writeSector(address, data);
                    return true;
                }
                return false;
            }, onSlower);
            if (write) {
                written++;
            }
            await this.progress(n + 1, sectors.length);
            const percent = Math.floor(((n + 1) * 100) / sectors.length);
            if (percent >= shown + 5 || n + 1 === sectors.length) { // the radio's text, each 5 %
                shown = percent;
                await this.screen.line('percent', `${percent}%`);
            }
            progress?.(n + 1, sectors.length, written);
        }
        // checked once more before the restart; a sector spoilt on the way is written again. A reply garbled on the way
        // (a CH340 at a fast speed) looks like a sector that differs: such a sector is asked again, and two replies that
        // don't agree are the link's fault (a step down), not the sector's
        const different = () => this.slower(async () => {
            const found = [];
            for (const [address, data] of sectors) {
                const crc = await this.sectorCrc(address);
                if (crc !== crc32(data)) {
                    if ((await this.sectorCrc(address)) !== crc) {
                        throw new LinkError(`the CRC replies for ${addressText(address)} differ`);
                    }
                    found.push([address, data]);
                }
            }
            return found;
        }, onSlower);
        let bad = await different();
        for (let round = 0; (round < 2) && bad.length; round++) {
            for (const [address, data] of bad) {
                await this.slower(() => this.writeSector(address, data), onSlower);
            }
            bad = await different();
        }
        if (bad.length) {
            throw new Error(`still different: ${bad.map(([a]) => addressText(a)).join(', ')} (the radio ` +
                'stays in the update: run again)');
        }
        // a moment on the screen before the radio goes: the last message is read
        await this.screen.line('title', written === 0 ? 'Up to date' : 'Done', GREEN);
        await this.screen.line('chip', 'Restarting', GREEN);
        await new Promise((resolve) => setTimeout(resolve, 700));
        await this.restart();
        return written;
    }
}

// The first place needle is in haystack, or -1
export function findBytes(haystack, needle) {
    outer:
    for (let i = 0; i + needle.length <= haystack.length; i++) {
        for (let k = 0; k < needle.length; k++) {
            if (haystack[i + k] !== needle[k]) {
                continue outer;
            }
        }
        return i;
    }
    return -1;
}

function u8(v) {
    return new Uint8Array([v]);
}

function u32(v) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, v);
    return b;
}

export function concat(...parts) {
    const size = parts.reduce((n, p) => n + p.length, 0);
    const out = new Uint8Array(size);
    let o = 0;
    for (const p of parts) {
        out.set(p, o);
        o += p.length;
    }
    return out;
}

// The SSTV page (OpenDMR #662): the image the radio sends, made from a picture and written to the radio on its own (not
// with the codeplug), and the radio's two images read back: the one received last and the one to send

import * as SSTV from '../../codeplug/sstv.js';
import {t} from '../../i18n.js';
import {icon} from '../../icons.js';
import {button, download, el, field, pageHead, pickFiles, progress, select, status, timeStamp, toast} from '../dom.js';
import {app, beginTransfer, endTransfer, fileStem, online, render} from '../state.js';

const PREVIEW_W = 400; // CSS pixels at most

let picture = null;       // the picture opened: {bitmap, name}
let modeIndex = 0;        // SSTV.MODES
let whole = false;        // the whole picture with black bars, else cut to the mode's shape
let prepared = null;      // {key, mode, rgba}: the picture at the mode's size
let busy = false;
const slots = {rx: null, tx: null}; // read back: {head, rgba} or {head: null} (no image there)

const duration = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

async function openPicture(file) {
    try {
        picture = {bitmap: await createImageBitmap(file), name: file.name};
        prepared = null;
    } catch (e) {
        toast(`${t('error')}: ${t('sstvBadPicture')}`, 6000);
    }
    render();
}

// The picture on the mode's cols x lines (M2, S2: 160 columns seen 320 wide): cut to its shape, or whole in black bars
function prepare() {
    const m = SSTV.MODES[modeIndex];
    const key = `${modeIndex} ${whole}`;
    if (!picture || ((prepared?.key === key) && (prepared.bitmap === picture.bitmap))) {
        return prepared;
    }
    const c = new OffscreenCanvas(m.cols, m.lines);
    const g = c.getContext('2d');
    const {width: w, height: h} = picture.bitmap;
    const shape = m.aspect / m.lines;
    g.fillStyle = '#000';
    g.fillRect(0, 0, m.cols, m.lines);
    g.imageSmoothingQuality = 'high';
    if (whole) { // fitted inside, in the mode's seen columns
        const s = Math.min(m.aspect / w, m.lines / h);
        const dw = w * s * (m.cols / m.aspect);
        const dh = h * s;
        g.drawImage(picture.bitmap, (m.cols - dw) / 2, (m.lines - dh) / 2, dw, dh);
    } else if (w / h > shape) { // wider: the sides cut
        const sw = h * shape;
        g.drawImage(picture.bitmap, (w - sw) / 2, 0, sw, h, 0, 0, m.cols, m.lines);
    } else {
        const sh = w / shape;
        g.drawImage(picture.bitmap, 0, (h - sh) / 2, w, sh, 0, 0, m.cols, m.lines);
    }
    prepared = {key, bitmap: picture.bitmap, mode: m, rgba: g.getImageData(0, 0, m.cols, m.lines).data};
    return prepared;
}

// A canvas of an image at the mode's size, shown at its seen shape
function imageCanvas(m, rgba) {
    const c = el('canvas', {width: m.cols, height: m.lines, class: 'sstv-image'});
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), m.cols, m.lines), 0, 0);
    c.style.width = `${Math.min(PREVIEW_W, m.aspect)}px`;
    c.style.aspectRatio = `${m.aspect} / ${m.lines}`;
    return c;
}

function savePng(m, rgba, which) {
    const c = document.createElement('canvas');
    c.width = m.aspect;
    c.height = m.lines;
    const src = new OffscreenCanvas(m.cols, m.lines);
    src.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), m.cols, m.lines), 0, 0);
    c.getContext('2d').drawImage(src, 0, 0, m.aspect, m.lines);
    c.toBlob((blob) => download(`${fileStem('radio')}-sstv-${which}-${timeStamp()}.png`, [blob], 'image/png'));
}

async function transfer(work) {
    if (!online() || busy || !beginTransfer()) {
        return;
    }
    busy = true;
    render();
    try {
        await work();
    } catch (e) {
        toast(`${t('error')}: ${e.message}`, 6000);
        status(t('error'));
    } finally {
        progress(0, 0);
        try {
            await app.link.speedDown();
            await app.link.closeScreen();
        } catch (e) {
            // the port went away
        }
        busy = false;
        endTransfer();
        render();
    }
}

// The slot to send: its header blanked first and written last, so the radio never takes half an image
function writeImage() {
    const p = prepare();
    if (!p) {
        return;
    }
    return transfer(async () => {
        const data = SSTV.buildSlot(p.mode, SSTV.encode(p.mode, p.rgba), Math.floor(Date.now() / 1000));
        const first = SSTV.SLOT_TX / SSTV.SECTOR;
        const count = data.length / SSTV.SECTOR;
        status(t('idSpeed'));
        await app.link.speedUp(SSTV.SLOT_TX);
        const put = async (k, bytes, n) => {
            await app.link.writeVerifiedSector(first + k, bytes, (baud) => {
                status(t('idRetrySlower').replace('{baud}', baud));
            });
            progress(n, count + 1);
            status(`${t('sstvWriting')} ${Math.floor(100 * n / (count + 1))}% (${app.link.baud} baud)`);
        };
        await put(0, new Uint8Array(SSTV.SECTOR).fill(0xFF), 1);
        for (let k = 1; k < count; k++) {
            await put(k, data.subarray(k * SSTV.SECTOR, (k + 1) * SSTV.SECTOR), k + 1);
        }
        await put(0, data.subarray(0, SSTV.SECTOR), count + 1);
        slots.tx = {head: SSTV.parseHead(data.subarray(0, SSTV.SECTOR)), rgba: SSTV.decode(p.mode,
            data.subarray(SSTV.dataAt(0)), new Array(SSTV.frames(p.mode)).fill(true))};
        status(t('sstvWritten'));
        toast(t('sstvWritten'));
    });
}

function readSlot(which) {
    const base = (which === 'rx') ? SSTV.SLOT_RX : SSTV.SLOT_TX;
    return transfer(async () => {
        status(t('sstvReading'));
        const checks = {};
        const head = SSTV.parseHead(await app.link.readCheckedSector(checks, base));
        if (!head) {
            slots[which] = {head: null};
            status(t('sstvSlotEmpty'));
            return;
        }
        const m = head.mode;
        const bytes = head.frames * SSTV.recordBytes(m);
        const sectors = Math.ceil(bytes / SSTV.SECTOR);
        const data = new Uint8Array(sectors * SSTV.SECTOR);
        await app.link.speedUp(SSTV.dataAt(base), true); // reads: a speed the CH340 reads at too (link.js)
        for (let k = 0; k < sectors; k++) {
            data.set(await app.link.readCheckedSector(checks, SSTV.dataAt(base) + (k * SSTV.SECTOR)), k * SSTV.SECTOR);
            progress(k + 1, sectors);
            status(`${t('sstvReading')} ${Math.floor(100 * (k + 1) / sectors)}% (${app.link.baud} baud)`);
        }
        slots[which] = {head, rgba: SSTV.decode(m, data, head.have)};
        status(`${m.name} ${head.written * SSTV.linesFrame(m)}/${m.lines}`);
    });
}

function slotView(which) {
    const s = slots[which];
    const read = el('button', {disabled: !online() || busy, onclick: () => readSlot(which)}, icon('download'),
        t(which === 'rx' ? 'sstvReadRx' : 'sstvReadTx'));
    if (!s) {
        return el('div', {class: 'sstv-slot'}, read);
    }
    if (!s.head) {
        return el('div', {class: 'sstv-slot'}, read, el('p', {class: 'muted'}, t('sstvSlotEmpty')));
    }
    const h = s.head;
    const end = (h.end === SSTV.END_COMPLETE) ? t('sstvComplete')
        : (h.end === SSTV.END_EARLY) ? t('sstvEndedEarly') : t('sstvIncomplete');
    return el('div', {class: 'sstv-slot'}, read,
        imageCanvas(h.mode, s.rgba),
        el('dl', {class: 'info'},
            el('dt', {}, t('sstvMode')), el('dd', {}, h.mode.name),
            el('dt', {}, t('sstvLines')), el('dd', {}, `${h.written * SSTV.linesFrame(h.mode)} / ${h.mode.lines} · ${end}`),
            h.time ? [el('dt', {}, t('sstvTime')), el('dd', {}, new Date(h.time * 1000).toLocaleString())] : null,
            h.freq ? [el('dt', {}, t('sstvFrequency')), el('dd', {}, `${(h.freq / 1e6).toFixed(5)} MHz`)] : null,
            (which === 'rx') ? [el('dt', {}, t('sstvOffset')), el('dd', {}, `${h.offset} Hz`)] : null),
        button(t('sstvSavePng'), 'save', () => savePng(h.mode, s.rgba, which)));
}

export function viewSstv(main) {
    const p = prepare();
    const m = SSTV.MODES[modeIndex];
    main.append(pageHead(t('sstv')),
        el('div', {class: 'general-cards'},
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('sstvSendTitle')),
                el('p', {class: 'muted'}, t('sstvSendIntro')),
                el('div', {class: 'id-sources'},
                    button(t('sstvOpenPicture'), 'open',
                        () => pickFiles({accept: 'image/*'}, ([file]) => openPicture(file)), 'primary')),
                el('p', {class: 'id-loaded'}, picture ? picture.name : t('sstvNoPicture')),
                el('div', {class: 'fields'},
                    field(t('sstvMode'), select(SSTV.MODES.map((x, i) => [i, `${x.name} · ${duration(SSTV.seconds(x))}`]),
                        modeIndex, (v) => {
                            modeIndex = Number(v);
                            render();
                        })),
                    field(t('sstvShape'), select([[0, t('sstvCut')], [1, t('sstvWhole')]], whole ? 1 : 0, (v) => {
                        whole = v === '1';
                        render();
                    }))),
                p ? imageCanvas(p.mode, p.rgba) : null,
                el('dl', {class: 'info'},
                    el('dt', {}, t('sstvSize')), el('dd', {}, `${m.aspect} × ${m.lines}`),
                    el('dt', {}, t('sstvDuration')), el('dd', {}, duration(SSTV.seconds(m)))),
                el('div', {class: 'id-write'},
                    el('button', {class: 'primary', disabled: !online() || busy || !p, onclick: writeImage},
                        icon('upload'), t('sstvWrite')),
                    online() ? null : el('span', {class: 'muted'}, t('idConnectFirst')))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('sstvRadioTitle')),
                el('p', {class: 'muted'}, t('sstvRadioIntro')),
                el('h4', {}, t('sstvReceived')), slotView('rx'),
                el('h4', {}, t('sstvToSend')), slotView('tx'))));
}

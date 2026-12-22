// The page's DOM helpers and form fields

import {frequencyCanTransmit, frequencyValid} from '../codeplug/codeplug.js';
import * as gb from '../gb2312.js';
import {t} from '../i18n.js';
import {icon} from '../icons.js';

export const $ = (id) => document.getElementById(id);

/* ---- small DOM helpers ---- */

export function el(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) {
            continue;
        }
        if (k === 'class') {
            e.className = v;
        } else if (k.startsWith('on')) {
            e.addEventListener(k.slice(2), v);
        } else if (k in e && k !== 'list') {
            e[k] = v;
        } else {
            e.setAttribute(k, v === true ? '' : v);
        }
    }
    for (const c of children.flat()) {
        if (c !== null && c !== undefined && c !== false) {
            e.append(c instanceof Node ? c : String(c));
        }
    }
    return e;
}

export function button(label, iconName, onclick, cls = '') {
    return el('button', {class: cls, onclick, title: label}, iconName ? icon(iconName) : null, label);
}

export function iconButton(iconName, title, onclick, cls = '') {
    return el('button', {class: 'ghost icon-only ' + cls, title, onclick}, icon(iconName));
}

export function toast(text, ms = 3500) {
    const box = $('toast');
    box.textContent = text;
    box.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => {
        box.hidden = true;
    }, ms);
}

export function status(text) {
    $('status').textContent = text;
}

export function progress(done, total) {
    $('progressBox').hidden = (total === 0) || (done >= total);
    $('progressBar').style.width = (total ? (100 * done / total) : 0) + '%';
}

// The top bar in two rows when one does not fit: the width its texts need depends on the language (css .two-rows).
// Called when the window, the language or a button's text changes
export function fitTopbar() {
    const bar = document.querySelector('.topbar');
    bar.classList.remove('two-rows');
    bar.classList.toggle('two-rows', bar.scrollWidth > bar.clientWidth + 1);
}

// A file for the user to keep: its name, the Blob parts, their type. The URL is let go a moment after: some browsers
// read it after click() returns
export function download(name, parts, type = 'application/octet-stream') {
    const url = URL.createObjectURL(new Blob(parts, {type}));
    const a = el('a', {href: url, download: name});
    document.body.append(a);
    a.click();
    setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
    }, 1000);
}

// Asks for files (folder: all the files of a folder): onFiles([File]) when some are chosen
export function pickFiles({accept = '', multiple = false, folder = false}, onFiles) {
    const input = el('input', folder ? {type: 'file', webkitdirectory: true} : {type: 'file', accept, multiple});
    input.addEventListener('change', () => {
        if (input.files.length) {
            onFiles([...input.files]);
        }
    });
    input.click();
}

// "20261128-1405": the time in a file name
export function timeStamp(d = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export function searchBox(onInput) {
    const input = el('input', {type: 'search', placeholder: t('filter')});
    input.addEventListener('input', () => onInput(input.value.trim().toLowerCase()));
    return [el('label', {class: 'search'}, icon('search'), input), input];
}

/* ---- form fields ---- */

// A "?" after a label: its help text (an i18n key) in a bubble over the page, the layout left as it is. One bubble
// at a time; a click elsewhere, Escape, scrolling or resizing closes it.
const helpBubble = {box: null, owner: null};

function closeHelp() {
    helpBubble.box?.remove();
    helpBubble.owner?.classList.remove('on');
    helpBubble.box = null;
    helpBubble.owner = null;
}

function openHelp(btn, key) {
    closeHelp();
    const box = el('div', {class: 'help-bubble', role: 'tooltip'}, t(key));
    document.body.append(box);
    const r = btn.getBoundingClientRect();
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const left = Math.max(8, Math.min(r.left + (r.width / 2) - 24, window.innerWidth - w - 8));
    const below = r.bottom + 8 + h <= window.innerHeight - 8;
    box.style.left = left + 'px';
    box.style.top = (below ? r.bottom + 8 : r.top - 8 - h) + 'px';
    box.style.setProperty('--arrow', (r.left + (r.width / 2) - left) + 'px');
    box.classList.add(below ? 'below' : 'above');
    btn.classList.add('on');
    helpBubble.box = box;
    helpBubble.owner = btn;
}

document.addEventListener('click', (e) => {
    if (helpBubble.box && !helpBubble.box.contains(e.target) && e.target !== helpBubble.owner) {
        closeHelp();
    }
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeHelp();
    }
});
window.addEventListener('resize', closeHelp);
document.addEventListener('scroll', closeHelp, true);

function helpButton(key) {
    const btn = el('button', {type: 'button', class: 'help-btn', title: t('help'), onclick: (e) => {
        e.preventDefault(); // not the checkbox of a label it is in
        e.stopPropagation();
        if (helpBubble.owner === btn) {
            closeHelp();
        } else {
            openHelp(btn, key);
        }
    }}, '?');
    return btn;
}

export function field(label, control, opts = {}) {
    return el('div', {class: 'field' + (opts.wide ? ' wide' : '')},
        el('label', {}, label, opts.help ? helpButton(opts.help) : null), control);
}

// A name: GB2312 bytes limited, the characters the radio can't show flagged
export function nameInput(value, maxBytes, onChange) {
    const input = el('input', {value, spellcheck: false});
    input.addEventListener('input', () => {
        const bad = gb.unencodable(input.value);
        input.classList.toggle('invalid', (bad.length > 0) || (gb.byteLength(input.value) > maxBytes));
        input.title = bad.length ? (t('unencodable') + bad.join(' ')) : '';
    });
    input.addEventListener('change', () => {
        const bad = gb.unencodable(input.value);
        if (bad.length) {
            toast(t('unencodable') + bad.join(' '));
        }
        input.value = gb.decode(Uint8Array.from(gb.encode(input.value, maxBytes)));
        input.classList.remove('invalid');
        onChange(input.value);
    });
    return input;
}

export function select(options, value, onChange) {
    const s = el('select', {}, options.map(([v, label]) =>
        el('option', {value: String(v), selected: String(v) === String(value)}, label)));
    s.addEventListener('change', () => onChange(s.value));
    return s;
}

export function check(label, value, onChange, help = null) {
    const c = el('input', {type: 'checkbox', checked: value});
    c.addEventListener('change', () => onChange(c.checked));
    return el('label', {class: 'check'}, c, label, help ? helpButton(help) : null);
}

export function valueInput(value, onChange, parse, format = (v) => v) {
    const input = el('input', {value: format(value), inputmode: 'decimal'});
    input.addEventListener('change', () => {
        const v = parse(input.value.trim());
        if (v === null) {
            input.classList.add('invalid');
            toast(t('badValue'));
            return;
        }
        input.classList.remove('invalid');
        input.value = format(v);
        onChange(v);
    });
    return input;
}

export const mhz = (hz) => (hz / 1e6).toFixed(5);

export function parseMhz(text) {
    const v = Math.round(parseFloat(text) * 1e5) * 10; // 10 Hz units
    return (Number.isFinite(v) && frequencyValid(v)) ? v : null;
}

export function parseTxMhz(text) { // a frequency the radio transmits on (the APRS beacon's)
    const v = parseMhz(text);
    return ((v !== null) && frequencyCanTransmit(v)) ? v : null;
}

export function intRange(lo, hi) {
    return (s) => {
        const v = Number(s);
        return (Number.isInteger(v) && v >= lo && v <= hi) ? v : null;
    };
}

export function pageHead(title, ...rest) {
    return el('div', {class: 'page-head'}, el('h2', {}, title), ...rest);
}

// A dialog: its body, then buttons [label, value, cls]; resolves with the value of the button pressed (null: closed)
export function dialog(title, body, buttons) {
    return new Promise((resolve) => {
        const d = el('dialog', {class: 'dialog'}, el('h3', {}, title), body,
            el('div', {class: 'dialog-actions'}, buttons.map(([label, value, cls]) =>
                el('button', {class: cls ?? '', onclick: () => {
                    d.close();
                    resolve(value);
                }}, label))));
        d.addEventListener('cancel', () => resolve(null));
        d.addEventListener('close', () => d.remove());
        document.body.append(d);
        d.showModal();
    });
}

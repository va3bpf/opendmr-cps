// The codeplug files and the CSV files

import {Codeplug} from '../codeplug/codeplug.js';
import * as CSV from '../codeplug/csv.js';
import * as L from '../codeplug/layout.js';
import {isZip, makeZip, readZip} from '../codeplug/zip.js';
import {t} from '../i18n.js';
import {dialog, download, el, toast} from './dom.js';
import {storeCodeplug} from './radio.js';
import {app, fileStem, linkFree, markKept, render} from './state.js';

const FILE_MAGIC = 'OPENDMR-CPS 1\n'; // our codeplug file: this line, then the window image (layout.js IMAGE_SIZE)

/* ---- files ---- */

export function saveFile() {
    if (!storeCodeplug()) {
        return;
    }
    download(fileStem('codeplug') + '.opendmr', [new TextEncoder().encode(FILE_MAGIC), app.codeplug.img]);
    markKept('file'); // handed to the browser: whether the user then keeps the download, the page cannot tell
}

export async function openFile(file) {
    const data = new Uint8Array(await file.arrayBuffer());
    const head = new TextEncoder().encode(FILE_MAGIC);
    if ((data.length !== head.length + L.IMAGE_SIZE) || !head.every((v, i) => data[i] === v)) {
        toast(t('badFile'));
        return;
    }
    if (!linkFree()) { // a transfer started while the file was read
        return;
    }
    app.codeplug = new Codeplug(data.slice(head.length));
    app.codeplug.settings.fromFile = true;
    app.selectedChannel = null;
    markKept('file');
    render();
}

/* ---- CSV (the OpenGD77 CPS's files) ---- */

export function exportCsv() {
    if (!storeCodeplug()) {
        return;
    }
    const enc = new TextEncoder();
    const zip = makeZip(CSV.exportCsv(app.codeplug).map((f) => ({name: f.name, data: enc.encode(f.text)})));
    download(fileStem('codeplug') + '-csv.zip', [zip], zip.type);
}

export async function importCsv(fileList) {
    const files = [];
    try {
        for (const f of fileList) {
            const bytes = new Uint8Array(await f.arrayBuffer());
            if (isZip(bytes)) {
                for (const z of await readZip(bytes)) {
                    if (/\.csv$/i.test(z.name)) {
                        files.push({name: z.name.split('/').pop(), text: CSV.decodeCsvBytes(z.data)});
                    }
                }
            } else {
                files.push({name: f.name, text: CSV.decodeCsvBytes(bytes)});
            }
        }
    } catch (e) {
        toast(t('error') + ': ' + e.message, 6000);
        return;
    }
    const names = files.map((f) => f.name).join(', ') || '—';
    const mode = await dialog(t('csvImport'), el('div', {},
        el('p', {}, t('csvFiles') + names),
        el('p', {class: 'muted'}, t('csvReplaceHelp')),
        el('p', {class: 'muted'}, t('csvAppendHelp'))),
    [[t('cancel'), null, 'ghost'], [t('csvAppend'), 'append'], [t('csvReplace'), 'replace', 'primary']]);
    if (!mode) {
        return;
    }
    if (!linkFree()) { // a transfer started meanwhile
        return;
    }
    const report = CSV.importCsv(app.codeplug, files, {replace: mode === 'replace', newChannel: (n) => {
        const ch = Codeplug.newChannel(n);
        ch.power = 0; // the CSV's Power ("Master": the radio's)
        return ch;
    }});
    app.selectedChannel = null;
    render();
    const summary = Object.entries(report.counts).map(([k, n]) => `${CSV.FILES[k]}: ${n}`).join(' · ');
    const lines = [...report.errors, ...report.warnings];
    if (!lines.length) {
        toast(t('csvImported') + ' ' + summary, 6000);
        return;
    }
    await dialog(report.errors.length ? t('csvFailed') : t('csvImported'), el('div', {},
        report.errors.length ? null : el('p', {}, summary),
        el('textarea', {rows: Math.min(16, lines.length + 1), readOnly: true, value: lines.join('\n')})),
    [[t('close'), null, 'primary']]);
}

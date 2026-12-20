// The DMR IDs page: the database written to the radio on its own

import * as DMR from '../../codeplug/dmrids.js';
import * as ODDB from '../../codeplug/oddb.js';
import {t} from '../../i18n.js';
import {icon} from '../../icons.js';
import {$, button, el, field, pageHead, pickFiles, progress, status, toast} from '../dom.js';
import {app, linkFree, online, render, setConnected} from '../state.js';

/* ---- the DMR ID database (not in the codeplug: written to the radio on its own) ---- */

const ID_WRITE_SPEED = 9000;   // the old format: bytes a second over the cable (measured: 300 KB in 32 s)
const ODDB_WRITE_SPEED = 18000; // ours, at 750000 baud (measured with id_db.py: 3.5 MB in about 3 minutes)
let dmrDb = null; // the ID list loaded: {entries, source}
let nxdnDb = null; // RadioID's NXDN IDs loaded (optional, #401): {entries, source}, the entries marked nxdn
// prefixes: the IDs kept; textLength / withCity: the OpenGD77 format for a firmware before 0.4.0, its CPS's defaults
// (not shown: our format has neither)
const dmrIdOptions = {textLength: DMR.DEFAULT_TEXT_LENGTH, withCity: false, prefixes: ''};
let dmrIdBusy = false;
let oddbCache = null; // {key, db, error}: our database of the list and prefixes (built in a few seconds)

// nxdn: the NXDN list (its IDs 1 - 65535), else the DMR one
async function loadDmrIds(file, nxdn = false) {
    status(t('idReading'));
    try {
        const text = await file.text();
        let entries;
        try {
            entries = DMR.parseCsv(text);
        } catch (e) {
            throw new Error(t('idBadCsv'));
        }
        if (nxdn) {
            entries = entries.filter((e) => e.id <= ODDB.NXDN_LAST).map((e) => ({...e, nxdn: true}));
            nxdnDb = {entries, source: file.name};
        } else {
            dmrDb = {entries, source: file.name};
        }
        oddbCache = null;
        status(`${t('idLoaded')} ${entries.length} ${t('idEntries')}`);
    } catch (e) {
        toast(`${t('error')}: ${e.message}`, 10000);
        status(t('error'));
    } finally {
        progress(0, 0);
    }
    render();
}

function dmrIdPrefixes() {
    return dmrIdOptions.prefixes.split(/[\s,;]+/).filter((p) => /^\d+$/.test(p));
}

// Our database of the lists (firmware 0.4.0 and later): built once for the lists and the prefixes. The NXDN IDs all
// of them (their numbers have no country prefix), below the DMR ones
function oddbPlan() {
    if (!dmrDb && !nxdnDb) {
        return null;
    }
    const prefixes = dmrIdPrefixes();
    const key = prefixes.join(' ');
    if (oddbCache?.key !== key || oddbCache.list !== dmrDb || oddbCache.nxdn !== nxdnDb) {
        const dmr = dmrDb?.entries ?? [];
        const entries = [...(nxdnDb?.entries ?? []),
            ...(prefixes.length ? dmr.filter((e) => prefixes.some((p) => String(e.id).startsWith(p))) : dmr)];
        const rows = ODDB.records(entries);
        oddbCache = {key, list: dmrDb, nxdn: nxdnDb, rows, db: null, error: null};
        try {
            oddbCache.db = rows.length ? ODDB.build(rows) : null;
        } catch (e) {
            oddbCache.error = e.message;
        }
    }
    return oddbCache;
}

// The old format (OpenGD77's, for a firmware before 0.4.0)
function dmrIdPlan() {
    const o = dmrIdOptions;
    const chosen = dmrDb ? DMR.select(dmrDb.entries, dmrIdPrefixes()) : [];
    const cap = DMR.capacity(o.textLength);
    const count = Math.min(chosen.length, cap);
    const bytes = DMR.HEADER + (count * DMR.recordLength(o.textLength));
    return {chosen, cap, count, bytes, minutes: Math.max(1, Math.round(bytes / ID_WRITE_SPEED / 60))};
}

const oddbMinutes = (db) => Math.max(1, Math.round((db.body.length + db.header.length) / ODDB_WRITE_SPEED / 60));

// Ours: the radio's CRC of each sector first, only the changed ones written; the header blanked first and written
// last, so the radio never reads half of it
async function writeOddb(db) {
    const sectors = ODDB.sectors(db);
    const header = sectors.pop();
    status(t('idSpeed'));
    const baud = await app.link.speedUp(ODDB.HEADER_AT);
    status(`${t('idComparing')} (${baud} baud)`);
    const changed = [];
    for (let i = 0; i < sectors.length; i++) {
        const s = sectors[i];
        if ((await app.link.sectorCrc(s.sector * ODDB.SECTOR)) !== ODDB.crc32(s.data)) {
            changed.push(s);
        }
        progress(i + 1, sectors.length);
    }
    const headerSame = (await app.link.sectorCrc(ODDB.HEADER_AT)) === ODDB.crc32(header.data);
    if (changed.length || !headerSame) {
        const all = changed.length + 2;
        const put = async (s, n) => {
            await app.link.writeVerifiedSector(s.sector, s.data, (baud) => {
                status(t('idRetrySlower').replace('{baud}', baud));
            });
            progress(n, all);
            status(`${t('idWriting')} ${Math.floor(100 * n / all)}% (${app.link.baud} baud)`);
        };
        await put({sector: header.sector, data: new Uint8Array(ODDB.SECTOR).fill(0xFF)}, 1); // no database meanwhile
        for (let i = 0; i < changed.length; i++) {
            await put(changed[i], i + 2);
        }
        await put(header, all);
    }
    return changed.length;
}

async function writeOldFormat(plan) {
    const o = dmrIdOptions;
    const db = DMR.build(plan.chosen, o.textLength, o.withCity);
    for (let i = 0; i < db.sectors.length; i++) {
        await app.link.writeSector(db.sectors[i].sector, db.sectors[i].data);
        progress(i + 1, db.sectors.length);
        status(`${t('idWriting')} ${Math.floor(100 * (i + 1) / db.sectors.length)}% (${app.link.baud} baud)`);
    }
    return db.count;
}

async function writeDmrIds() {
    if (!online() || !(dmrDb || nxdnDb) || dmrIdBusy || !linkFree()) {
        return;
    }
    dmrIdBusy = true;
    let transferStarted = false;
    $('btnRead').disabled = true;
    $('btnWrite').disabled = true;
    render();
    try {
        // the firmware: 0.4.0 and later answer 'D' 'K' and read our database
        const ours = (await app.link.sectorCrc(ODDB.HEADER_AT)) !== null;
        if (ours) {
            const plan = oddbPlan();
            if (!plan?.db) {
                throw new Error(plan?.error ?? t('idNone'));
            }
            if (!window.confirm(t('idWriteConfirmNew').replace('{n}', plan.db.records).replace('{m}', oddbMinutes(plan.db)))) {
                return;
            }
            transferStarted = true;
            const written = await writeOddb(plan.db);
            status(`${t('idWritten')}: ${plan.db.records} ${t('idEntries')} (${written} ${t('idSectorsChanged')})`);
        } else { // OpenGD77's format: DMR IDs only
            const plan = dmrIdPlan();
            if (!plan.count) {
                throw new Error(t('idNone'));
            }
            if (!window.confirm(t('idWriteConfirmOld').replace('{n}', plan.count).replace('{m}', plan.minutes))) {
                return;
            }
            transferStarted = true;
            const count = await writeOldFormat(plan);
            status(`${t('idWritten')}: ${count} ${t('idEntries')}`);
        }
        toast(t('idWritten'));
    } catch (e) {
        toast(t('error') + ': ' + e.message, 6000);
        status(t('error'));
    } finally {
        progress(0, 0);
        try {
            if (transferStarted && online()) {
                await app.link.speedDown(); // the radio is back at 115200 by itself after 5 s of quiet
                await app.link.closeScreen();
            }
        } catch (e) {
            // the port went away
        }
        dmrIdBusy = false;
        setConnected(!!app.link?.connected); // the buttons back, the page redrawn
    }
}

export function viewDmrIds(main) {
    const o = dmrIdOptions;
    const old = dmrIdPlan();
    const plan = oddbPlan();
    const db = plan?.db;
    // as the radio shows a caller: the callsign, the name, the city and state, the country
    const shown = (r) => [r[1], r[2], [r[3], r[4]].filter((s) => s).join(', '), r[5]].filter((s) => s).join(' · ');
    const rows = plan?.rows ?? [];
    const mine = rows.find((r) => r[0] === app.codeplug.general.dmrId);
    const samples = [...(mine ? [mine] : []), ...rows.filter((r) => r !== mine).slice(0, mine ? 4 : 5)];
    const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
    const prefixInput = el('input', {value: o.prefixes, placeholder: '302 310', spellcheck: false});
    prefixInput.addEventListener('change', () => {
        o.prefixes = prefixInput.value.trim();
        render();
    });
    main.append(pageHead(t('dmrIds')),
        el('div', {class: 'general-cards'},
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('idSource')),
                el('p', {class: 'muted'}, t('idIntro')),
                el('div', {class: 'id-sources'},
                    button(t('idDownload'), 'download', () => window.open(DMR.RADIOID_CSV, '_blank', 'noopener')),
                    button(t('idOpenCsv'), 'open', () => pickFiles({accept: '.csv,text/csv'}, ([file]) => loadDmrIds(file)),
                        'primary')),
                el('p', {class: 'id-loaded'}, dmrDb ? `${dmrDb.entries.length} ${t('idEntries')} · ${dmrDb.source}`
                    : t('idNone'))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('idNxdnTitle')),
                el('p', {class: 'muted'}, t('idNxdnIntro')),
                el('div', {class: 'id-sources'},
                    button(t('idNxdnDownload'), 'download',
                        () => window.open(DMR.RADIOID_NXDN_CSV, '_blank', 'noopener')),
                    button(t('idOpenCsv'), 'open',
                        () => pickFiles({accept: '.csv,text/csv'}, ([file]) => loadDmrIds(file, true)))),
                el('p', {class: 'id-loaded'}, nxdnDb ? `${nxdnDb.entries.length} ${t('idEntries')} · ${nxdnDb.source}`
                    : t('idNxdnNone'))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('idOptions')),
                el('div', {class: 'fields'}, field(t('idPrefixes'), prefixInput)),
                el('p', {class: 'muted id-hint'}, t('idPrefixHint'))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('idSummary')),
                (dmrDb || nxdnDb) ? el('dl', {class: 'info'},
                    el('dt', {}, t('idSelected')), el('dd', {}, db ? db.records : '–'),
                    nxdnDb ? [el('dt', {}, t('idNxdnCount')), el('dd', {}, nxdnDb.entries.length)] : null,
                    el('dt', {}, t('idCountries')), el('dd', {}, db ? db.countries : '–'),
                    el('dt', {}, t('idSize')), el('dd', {}, db ? mb(db.body.length + db.header.length) : '–'),
                    el('dt', {}, t('idTime')), el('dd', {}, db ? t('idMinutesNew').replace('{m}', oddbMinutes(db)) : '–'))
                    : el('p', {class: 'id-next'}, t('idNoListYet')),
                plan?.error ? el('p', {class: 'id-warn'}, `${plan.error} ${t('idFewerCountries')}`) : null,
                samples.length ? el('div', {class: 'id-preview'},
                    el('div', {class: 'muted'}, t('idPreview')),
                    samples.map((r) => el('div', {class: 'id-sample'}, el('span', {class: 'dim'}, r[0]), ' ', shown(r))))
                    : null,
                el('div', {class: 'id-write'},
                    el('button', {class: 'primary', disabled: !online() || dmrIdBusy || !(dmrDb || nxdnDb) || (!db && !old.count),
                        onclick: writeDmrIds}, icon('upload'), t('idWrite')),
                    online() ? null : el('span', {class: 'muted'}, t('idConnectFirst'))),
                el('p', {class: 'muted id-hint'}, t('idFirmwareNote')))));
}

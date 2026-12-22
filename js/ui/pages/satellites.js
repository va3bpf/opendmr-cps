// The satellites page and the orbits (TLE) it fetches

import * as SAT from '../../codeplug/satellites.js';
import {t} from '../../i18n.js';
import {icon} from '../../icons.js';
import {$, button, download, el, field, mhz, pageHead, pickFiles, select, status, toast, valueInput} from '../dom.js';
import {app, checkUnsaved} from '../state.js';

/* ---- satellites ---- */

const CTCSS_LIST = [670, 693, 719, 744, 770, 797, 825, 854, 885, 915, 948, 974, 1000, 1035, 1072, 1109, 1148, 1188,
    1230, 1273, 1318, 1365, 1413, 1462, 1514, 1567, 1598, 1622, 1655, 1679, 1713, 1738, 1773, 1799, 1835, 1862, 1899,
    1928, 1966, 1995, 2035, 2065, 2107, 2181, 2257, 2291, 2336, 2418, 2503, 2541];

function parseMhzAny(text) { // a satellite frequency: any value, not only the radio's bands
    const v = Math.round(parseFloat(text) * 1e5) * 10;
    return (Number.isFinite(v) && v > 0 && v < 4e9) ? v : null;
}

export function satAgeDays(s) {
    const d = SAT.epochDate(s);
    return d ? Math.floor((Date.now() - d.getTime()) / 86400000) : null;
}

// Where the TLEs come from (the satellites page's choice, kept in the browser)
const tleSource = 'auto'; // AMSAT (through serve.py), then CelesTrak, then the TLE API

// The TLEs of these satellites from the chosen source; auto: AMSAT (through serve.py), then CelesTrak's amateur group,
// then the TLE API one by one for those still missing (CelesTrak not asked one by one: it blocks an address that asks
// too often). Returns the notes: what failed ("name: reason"), sources refused, orbits too old
export async function fetchTles(sats, progressText = t('updateTle')) {
    const notes = [];
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    let rest = [...sats];
    const used = [];
    const take = (map, source) => {
        const before = rest.length;
        rest = rest.filter((s) => {
            const tle = s.catalog && map.get(s.catalog);
            if (tle) {
                Object.assign(s, SAT.fromTleLines(tle.line1, tle.line2));
                app.codeplug.satellitesDirty = true;
            }
            return !tle;
        });
        if (rest.length < before && !used.includes(source)) {
            used.push(source);
        }
        const text = `${progressText} ${sats.length - rest.length} / ${sats.length}`;
        status(text);
        const b = document.getElementById('satUpdate');
        if (b) {
            b.lastChild.textContent = text;
        }
    };
    status(`${progressText} …`);
    const auto = tleSource === 'auto';
    if (auto || tleSource === 'amsat') {
        try {
            take(await SAT.fetchAmsat(), 'AMSAT');
        } catch (e) {
            console.warn('AMSAT', e);
            if (!auto || !e.noServer) {
                notes.push(e.noServer ? t('amsatNeedsServer') : `AMSAT: ${e.message || e}`);
            }
        }
    }
    if (rest.length && (auto || tleSource === 'celestrak')) {
        try {
            take(await SAT.fetchAmateurGroup(), 'CelesTrak');
        } catch (e) {
            console.warn('CelesTrak', e);
            notes.push((/HTTP 403|Failed to fetch|NetworkError/.test(e.message)) ? t('celestrakBlocked') : `${t('celestrakDown')}: ${e.message || e}`);
        }
    }
    if (rest.length && (auto || tleSource === 'tleapi')) {
        for (const s of [...rest]) {
            try {
                if (!s.catalog) {
                    throw new Error(t('noCatalog'));
                }
                take(new Map([[s.catalog, await SAT.fetchTleApi(s.catalog)]]), 'TLE API');
            } catch (e) {
                console.warn('TLE API', s.name, e);
            }
            await pause(250);
        }
    }
    for (const s of rest) {
        notes.push(`${s.name}: ${s.catalog ? t('tleNotFound') : t('noCatalog')}`);
    }
    const old = sats.filter((s) => (satAgeDays(s) ?? 0) > 30).map((s) => `${s.name} (${satAgeDays(s)} ${t('days')})`);
    if (old.length) {
        notes.push(`${t('tleOld')}: ${old.join(', ')}`);
    }
    return notes;
}

// All the satellites of the chosen source's file (AMSAT, else CelesTrak's amateur group): Map catalog -> TLE
async function fetchTleCatalog() {
    const errors = [];
    const order = (tleSource === 'celestrak') ? ['celestrak'] : (tleSource === 'amsat') ? ['amsat'] : ['amsat', 'celestrak'];
    for (const src of order) {
        try {
            return (src === 'amsat') ? await SAT.fetchAmsat() : await SAT.fetchAmateurGroup();
        } catch (e) {
            if (src === 'amsat') {
                errors.push(e.noServer ? t('amsatNeedsServer') : `AMSAT: ${e.message}`);
            } else {
                errors.push((/HTTP 403|Failed to fetch|NetworkError/.test(e.message)) ? t('celestrakBlocked') : `CelesTrak: ${e.message}`);
            }
        }
    }
    throw new Error(errors.join('\n'));
}

// A short name for the radio (8 characters): the designation in brackets when there is one ("SAUDISAT 1C (SO-50)")
function shortSatName(name, catalog) {
    const inner = /\(([^)]+)\)/.exec(name);
    return (inner ? inner[1] : (name || catalog)).trim().slice(0, 8);
}

let tleLoading = null;

function orbitState(s) {
    const age = satAgeDays(s);
    if (age === null) {
        return 'none';
    }
    return (age <= 14) ? 'fresh' : 'old';
}

// The newer orbit of the file for the satellites that have one; true when one changed
export function refreshOrbits(map) {
    let changed = false;
    for (const s of app.codeplug.satellites) {
        const x = s.catalog && map.get(s.catalog);
        if (x) {
            const fresh = SAT.fromTleLines(x.line1, x.line2);
            if (fresh.tle1 !== s.tle1 || fresh.tle2 !== s.tle2) {
                Object.assign(s, fresh);
                changed = true;
            }
        }
    }
    if (changed) {
        app.codeplug.satellitesDirty = true;
        checkUnsaved(); // fetched after a wait: maybe with this page no longer shown
    }
    return changed;
}

export async function loadTleCatalog() {
    tleLoading ??= (async () => {
        try {
            const map = await fetchTleCatalog();
            app.tleCatalog = {map, time: new Date()};
        } catch (e) {
            app.tleCatalog = {map: new Map(), error: e.message};
        }
        tleLoading = null;
    })();
    return tleLoading;
}

// Unticked satellites edited (catalog -> satellite): what they get once ticked
const satDrafts = new Map();

// The common satellites: the user's own list (kept in the browser) or our presets
let satList = SAT.loadList();
const commonSats = () => satList ?? SAT.PRESETS;

function setSatList(list) {
    satList = list;
    SAT.saveList(list);
}

// Tick the satellites to have in the radio: the common ones first (frequencies known), the others of the orbit file
// below. Orbits come by themselves (here, and again before writing); a name opens its editor
export function viewSatellites(main) {
    let selected = null;
    let preview = null; // an unticked satellite clicked: its details, read only
    let filter = '';
    let presetOf = new Map(); // the common satellites by key (draw())
    const mhzOrEmpty = (hz) => (hz ? mhz(hz) : '');
    // catalog numbers are not stored in the radio: the presets give them by name
    for (const s of app.codeplug.satellites) {
        s.catalog ||= commonSats().find((p) => p.name === s.name)?.catalog ?? '';
    }
    const changed = () => {
        app.codeplug.satellitesDirty = true;
        $('countSatellites').textContent = app.codeplug.satellites.length || '';
    };
    const inRadio = (key) => app.codeplug.satellites.find((s) => SAT.satKey(s) === key);
    // an unticked satellite as it would go in: its preset or name, its orbit, what was edited of it
    const draftFor = (entry) => {
        if (!satDrafts.has(entry.catalog)) {
            const s = SAT.newSatellite(presetOf.get(entry.catalog) ?? {name: entry.short, catalog: entry.catalog});
            const x = app.tleCatalog?.map.get(entry.catalog);
            if (x) {
                Object.assign(s, SAT.fromTleLines(x.line1, x.line2));
            }
            satDrafts.set(entry.catalog, s);
        }
        return satDrafts.get(entry.catalog);
    };
    const putIn = (entry) => {
        if (app.codeplug.satellites.length >= SAT.SATELLITES_MAX) {
            toast(t('satFull'));
            return null;
        }
        const s = draftFor(entry);
        satDrafts.delete(entry.catalog);
        app.codeplug.satellites.push(s);
        changed();
        return s;
    };
    const box = el('div', {class: 'sat-page'});
    main.append(box);

    if (!app.tleCatalog) {
        loadTleCatalog().then(() => {
            refreshOrbits(app.tleCatalog.map);
            draw();
        });
    }

    function orbitLine() {
        if (!app.tleCatalog) {
            return el('span', {class: 'muted'}, t('orbitsLoading'));
        }
        if (app.tleCatalog.error) {
            return el('span', {class: 'warn-text'}, t('orbitsFailed'), ' ',
                el('a', {href: '#', onclick: (e) => {
                    e.preventDefault();
                    app.tleCatalog = null;
                    draw();
                    loadTleCatalog().then(() => {
                        refreshOrbits(app.tleCatalog.map);
                        draw();
                    });
                }}, t('retry')),
                el('span', {class: 'muted small', title: app.tleCatalog.error}, ' ⓘ'));
        }
        const old = app.codeplug.satellites.filter((s) => orbitState(s) !== 'fresh');
        return el('span', {class: old.length ? 'warn-text' : 'muted'},
            old.length ? `${t('orbitsSomeOld')}: ${old.map((s) => s.name).join(', ')}` :
                `${t('orbitsUpdatedAt')} ${app.tleCatalog.time.toLocaleTimeString().slice(0, 5)}`);
    }

    // One satellite of the table: ticked = in the radio
    function row(entry) {
        const sat = inRadio(entry.catalog);
        const preset = presetOf.get(entry.catalog);
        const known = sat ?? satDrafts.get(entry.catalog) ?? preset;
        const tick = el('input', {type: 'checkbox', checked: !!sat});
        tick.addEventListener('click', (e) => e.stopPropagation());
        tick.addEventListener('change', () => {
            if (tick.checked) {
                const s = putIn(entry);
                if (!s) {
                    tick.checked = false;
                    return;
                }
                selected = s;
                preview = null;
            } else {
                satDrafts.set(entry.catalog, sat); // its edits kept if ticked again
                app.codeplug.satellites = app.codeplug.satellites.filter((s) => s !== sat);
                if (selected === sat) {
                    selected = null;
                }
            }
            changed();
            draw();
        });
        let orbit;
        if (sat) {
            const state = orbitState(sat);
            const age = satAgeDays(sat);
            orbit = el('span', {class: 'orbit ' + state}, state === 'none' ? t('orbitNone') :
                (age === 0 ? t('today') : `${age} ${t('days')}`));
        } else {
            orbit = el('span', {class: 'muted small'}, app.tleCatalog?.map.has(entry.catalog) ? t('orbitAvailable') : '—');
        }
        const gone = sat && app.tleCatalog && !app.tleCatalog.error && sat.catalog && !app.tleCatalog.map.has(sat.catalog);
        const cell = (v) => el('td', {class: 'mono' + (sat ? '' : ' dim')}, v ? mhz(v) : '');
        const isSelected = sat ? (sat === selected) : (preview?.catalog === entry.catalog);
        return el('tr', {class: (sat ? 'on' : 'off') + (isSelected ? ' selected' : ''), onclick: () => {
            selected = sat ?? null;
            preview = sat ? null : entry;
            draw();
        }},
        el('td', {class: 'check-cell'}, tick),
        el('td', {class: 'name'}, sat?.name ?? entry.short),
        el('td', {class: 'dim small full-name'}, (entry.name && entry.name !== (sat?.name ?? entry.short)) ? entry.name : ''),
        cell(known?.voiceRx),
        cell(known?.voiceTx),
        el('td', {class: 'dim'}, known?.ctcss ? (known.ctcss / 10).toFixed(1) : ''),
        cell(known?.aprsRx),
        el('td', {}, orbit, gone ? el('span', {class: 'orbit old', title: t('goneLong'), style: 'margin-left:6px'}, t('gone')) : null),
        el('td', {class: 'mono dim'}, /^\d+$/.test(entry.catalog) ? entry.catalog : ''));
    }

    function draw() {
        const catalog = app.tleCatalog?.map ?? new Map();
        const f = filter.trim().toLowerCase();
        const match = (x) => !f || x.short.toLowerCase().includes(f) || (x.name ?? '').toLowerCase().includes(f) ||
            String(x.catalog).includes(f);
        presetOf = new Map(commonSats().map((p) => [SAT.satKey(p), p]));
        const common = commonSats().map((p) => ({catalog: SAT.satKey(p), short: p.name,
            name: (p.catalog && catalog.get(p.catalog)?.name) || ''}));
        // a satellite keeps its place when ticked: "mine" are only those the orbit file does not have
        const mine = app.codeplug.satellites.filter((s) => !presetOf.has(SAT.satKey(s)) && !catalog.has(s.catalog))
            .map((s) => ({catalog: SAT.satKey(s), short: s.name, name: ''}));
        const others = [...catalog.values()]
            .filter((x) => !presetOf.has(x.catalog))
            .map((x) => ({catalog: x.catalog, short: shortSatName(x.name, x.catalog), name: x.name}))
            .sort((a, b) => a.short.localeCompare(b.short));
        const group = (title, entries) => {
            const shown = entries.filter(match);
            return shown.length ? [el('tr', {class: 'group-row'}, el('td', {colspan: 9}, `${title} (${shown.length})`)),
                ...shown.map(row)] : [];
        };
        const drawer = el('div', {class: 'card drawer'});
        if (selected && app.codeplug.satellites.includes(selected)) {
            drawer.append(...satelliteEditor(selected));
        } else if (preview && !inRadio(preview.catalog)) {
            drawer.append(...satelliteEditor(draftFor(preview), preview));
        } else {
            drawer.append(el('div', {class: 'empty'}, t('satPickHint')));
        }
        const focused = document.activeElement?.classList?.contains('sat-search');
        const scrolled = box.querySelector('.table-wrap')?.scrollTop ?? 0; // kept across the redraw
        const drawerScrolled = box.querySelector('.drawer')?.scrollTop ?? 0;
        box.replaceChildren(
            pageHead(t('satellites'), el('span', {class: 'count-chip'},
                `${t('chosen')} ${app.codeplug.satellites.length} / ${SAT.SATELLITES_MAX}`)),
            el('p', {class: 'sat-intro'}, t('satIntro'), el('br'), orbitLine()),
            el('div', {class: 'work'},
                el('div', {class: 'card', style: 'flex:1;min-width:0'},
                    ...listTools(),
                    el('div', {class: 'table-wrap'},
                        el('table', {class: 'grid sat-table'},
                            el('thead', {}, el('tr', {}, el('th', {class: 'check-cell'}),
                                ...['name', 'fullName', 'downlink', 'uplink', 'CTCSS', 'APRS', 'orbit', 'catalog']
                                    .map((k) => el('th', {}, t(k))))),
                            el('tbody', {},
                                ...group(t('commonSats'), common),
                                ...group(t('mySats'), mine),
                                ...group(t('otherSats'), others))))),
                drawer));
        box.querySelector('.table-wrap').scrollTop = scrolled;
        box.querySelector('.drawer').scrollTop = drawerScrolled;
        if (focused) {
            const s = box.querySelector('.sat-search');
            s.focus();
            s.setSelectionRange(s.value.length, s.value.length);
        }
    }

    // Select all the common satellites (or none), and the list and orbits fetched again; then the common list's own
    // tools: a new satellite, the list imported, exported, back to ours
    function listTools() {
        const list = commonSats();
        const commonIn = list.filter((p) => inRadio(SAT.satKey(p)));
        const all = el('input', {type: 'checkbox', checked: commonIn.length === list.length});
        all.indeterminate = commonIn.length > 0 && commonIn.length < list.length;
        all.addEventListener('change', () => {
            if (all.checked) {
                for (const p of list) {
                    if (inRadio(SAT.satKey(p))) {
                        continue;
                    }
                    if (app.codeplug.satellites.length >= SAT.SATELLITES_MAX) {
                        toast(t('satFull'));
                        break;
                    }
                    const s = SAT.newSatellite(p);
                    const x = p.catalog && app.tleCatalog?.map.get(p.catalog);
                    if (x) {
                        Object.assign(s, SAT.fromTleLines(x.line1, x.line2));
                    }
                    app.codeplug.satellites.push(s);
                }
            } else {
                app.codeplug.satellites = app.codeplug.satellites.filter((s) => !presetOf.has(SAT.satKey(s)));
                if (selected && !app.codeplug.satellites.includes(selected)) {
                    selected = null;
                }
            }
            changed();
            draw();
        });
        const refresh = button(tleLoading ? t('orbitsLoading') : t('updateTle'), 'download', () => {
            app.tleCatalog = null;
            draw();
            loadTleCatalog().then(() => {
                refreshOrbits(app.tleCatalog.map);
                draw();
                toast(app.tleCatalog.error ? t('orbitsFailed') :
                    `${t('listRefreshed')}: ${app.tleCatalog.map.size} ${t('satsInFileShort')}`);
            });
        }, 'ghost');
        refresh.disabled = !!tleLoading;
        const search = el('input', {type: 'search', class: 'sat-search', placeholder: t('filter'), value: filter});
        search.addEventListener('input', () => {
            filter = search.value;
            draw();
        });
        const importList = () => pickFiles({accept: '.json,application/json'}, async ([file]) => {
            try {
                setSatList(SAT.parseListFile(await file.text()));
                toast(`${t('satListImported')}: ${satList.length}`);
            } catch (e) {
                toast(`${t('satListBad')}: ${e.message}`, 8000);
            }
            draw();
        });
        const newSat = button(t('newSat'), 'plus', () => {
            if (app.codeplug.satellites.length >= SAT.SATELLITES_MAX) {
                toast(t('satFull'));
                return;
            }
            let n = 1;
            while (inRadio(`NEW${n}`) || presetOf.has(`NEW${n}`)) {
                n++;
            }
            const s = SAT.newSatellite({name: `NEW${n}`});
            app.codeplug.satellites.push(s);
            changed();
            selected = s;
            preview = null;
            draw();
        }, 'ghost');
        const exportList = button(t('satListExport'), 'download', () => {
            download('opendmr-satellites.json', [SAT.listFile(commonSats())], 'application/json');
        }, 'ghost');
        const reset = satList ? button(t('satListReset'), null, () => {
            if (confirm(t('satListResetAsk'))) {
                setSatList(null);
                draw();
            }
        }, 'ghost') : null;
        return [
            el('div', {class: 'sat-tools'},
                el('label', {class: 'sat-all'}, all, t('selectAllCommon')),
                el('label', {class: 'search'}, icon('search'), search),
                el('span', {style: 'flex:1'}),
                app.tleCatalog && !app.tleCatalog.error ? el('span', {class: 'muted small'},
                    `${t('listOf')} ${app.tleCatalog.time.toLocaleTimeString().slice(0, 5)}`) : null,
                refresh),
            el('div', {class: 'sat-tools'},
                el('span', {class: 'muted small'}, satList ? t('satListMine') : t('satListOurs')),
                el('span', {style: 'flex:1'}),
                newSat, button(t('satListImport'), 'open', importList, 'ghost'), exportList, reset),
        ];
    }

    // The editor of one satellite: its frequencies, and a TLE of its own when no source has one
    function satelliteEditor(s, draft = null) {
        const tones = [[0, t('none')], ...CTCSS_LIST.map((v) => [v, (v / 10).toFixed(1)])];
        const tleBox = el('textarea', {rows: 3, spellcheck: false, placeholder: t('pasteTleOne')});
        const epoch = SAT.epochDate(s);
        const edit = () => {
            if (!draft) {
                changed(); // a draft is not in the radio: nothing to write yet
            }
        };
        const freq = (label, key) => field(label, valueInput(s[key], (v) => {
            s[key] = v;
            edit();
            draw();
        }, (x) => (x === '' ? 0 : parseMhzAny(x)), mhzOrEmpty));
        // the common list: this satellite put in it with what it has now (its TLE when no orbit file has it), or out
        const key = SAT.satKey(s);
        const listed = presetOf.has(key);
        const saveToList = () => {
            const entry = SAT.toListEntry(s, !(s.catalog && app.tleCatalog?.map.has(s.catalog)));
            if (!entry) {
                toast(t('satListBad'));
                return;
            }
            const list = [...commonSats()];
            const at = list.findIndex((p) => SAT.satKey(p) === key);
            list.splice((at < 0) ? list.length : at, (at < 0) ? 0 : 1, entry);
            setSatList(list);
            toast(t('satListSaved'));
            draw();
        };
        const removeFromList = () => {
            setSatList(commonSats().filter((p) => SAT.satKey(p) !== key));
            toast(t('satListRemoved'));
            draw();
        };
        return [
            el('div', {class: 'drawer-head'}, el('h3', {}, s.name),
                draft ? button(t('addToRadio'), 'plus', () => {
                    if (putIn(draft)) {
                        selected = s;
                        preview = null;
                        draw();
                    }
                }, 'primary') : el('span', {class: 'tag'}, t('inRadio'))),
            el('div', {class: 'sat-list-actions'},
                button(t(listed ? 'satListUpdate' : 'satListAdd'), listed ? null : 'plus', saveToList, 'ghost'),
                listed ? button(t('satListRemove'), null, removeFromList, 'ghost') : null),
            el('div', {class: 'section'}, el('div', {class: 'fields'},
                field(t('name'), valueInput(s.name, (v) => {
                    s.name = v;
                    edit();
                    draw();
                }, (x) => (/^[\x20-\x7e]{1,8}$/.test(x) ? x : null))),
                field(t('catalog'), valueInput(s.catalog, (v) => {
                    s.catalog = v;
                    edit();
                }, (x) => (/^\d{0,6}$/.test(x) ? x : null))))),
            el('div', {class: 'section'}, el('h4', {}, t('voice')), el('div', {class: 'fields'},
                freq(t('downlink'), 'voiceRx'), freq(t('uplink'), 'voiceTx'),
                field('CTCSS', select(tones, s.ctcss, (v) => {
                    s.ctcss = +v;
                    edit();
                })),
                field(t('armTone'), select(tones, s.armCtcss, (v) => {
                    s.armCtcss = +v;
                    edit();
                })),
                field(t('satDigitalMode'), select(SAT.DIGITAL_MODES, s.digitalMode ?? 0, (v) => {
                    s.digitalMode = +v;
                    edit();
                })))),
            el('div', {class: 'section'}, el('h4', {}, 'APRS'), el('div', {class: 'fields'},
                freq(t('downlink'), 'aprsRx'), freq(t('uplink'), 'aprsTx'))),
            el('div', {class: 'section'}, el('h4', {}, t('otherFreq')), el('div', {class: 'fields'},
                freq(t('downlink'), 'otherRx'), freq(t('uplink'), 'otherTx'))),
            el('div', {class: 'section'}, el('h4', {}, t('orbit')),
                el('p', {class: 'muted small', style: 'margin:0 0 8px'},
                    epoch ? `${t('epoch')} ${epoch.toISOString().slice(0, 16).replace('T', ' ')} UTC` : t('orbitNone'),
                    s.catalog ? [' · ', el('a', {href: `https://db.satnogs.org/satellite/${s.catalog}`, target: '_blank',
                        rel: 'noopener'}, 'SatNOGS')] : null),
                tleBox,
                el('div', {style: 'margin:8px 0 14px'}, button(t('useTle'), null, () => {
                    const found = SAT.parseTleText(tleBox.value)[0];
                    if (!found) {
                        toast(t('badTle'));
                        return;
                    }
                    Object.assign(s, SAT.fromTleLines(found.line1, found.line2));
                    s.catalog ||= found.catalog;
                    edit();
                    draw();
                }))),
        ];
    }

    draw();
}

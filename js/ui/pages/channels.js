// The channels and VFO pages, and the channel editor they share

import {Codeplug, M17_CAN_MAX, MODES, NXDN_RAN_MAX, P25_NAC_ANY, POWER_LEVELS, STEPS_HZ, TA_TX, YSF_DGID_MAX,
    toneChoices} from '../../codeplug/codeplug.js';
import {t} from '../../i18n.js';
import {button, check, el, field, iconButton, intRange, mhz, nameInput, pageHead, parseMhz, searchBox, select,
    valueInput} from '../dom.js';
import {parseDegrees, showDegrees} from './aprs.js';
import * as DL from '../../codeplug/dstar_lists.js';
import {app, counts, radioSettings} from '../state.js';


// A D-STAR channel's repeater (OpenDMR #592): the D-STAR settings' (General), or a place of the D-STAR repeaters list
function dstarRepeaterOptions() {
    const d = app.codeplug.dstar;
    const settings = (d.repeater && d.module) ? `${d.repeater} ${d.module}` : '—';
    return [[0, `${t('dstarSettingsRepeater')} (${settings})`],
        ...app.codeplug.dstarRepeaters.map((r, i) => [i + 1, r]).filter(([, r]) => DL.repeaterUsable(r))
            .map(([n, r]) => [n, `${n}: ${r.call} ${r.module}`])];
}
function contactName(index) {
    const c = app.codeplug.contacts.find((x) => x.index === index);
    return c ? c.name : '';
}

function rxGroupName(number) {
    return app.codeplug.rxGroups.find((g) => g.number === number)?.name ?? '';
}

/* ---- the channel editor (channels and VFOs) ---- */

// The default power (Radio settings) the radio has after a write, null when not known: the editor's settings are only
// written when changed here, those of an opened file are not (OpenDMR #804)
function defaultPower() {
    const s = radioSettings();
    return s?.valid ? Math.min(s.get('txPower'), POWER_LEVELS.length - 1) + 1 : null;
}

// The power of a channel or VFO: its own. 0 (written so before) follows the default power; a VFO shows it as its own,
// as the firmware takes it when it reads the VFO, but keeps 0 until a power is picked (the firmware writes it only then)
function powerSelect(ch, vfo, set) {
    const dflt = defaultPower();
    const shown = (vfo && ch.power === 0 && dflt) ? dflt : ch.power;
    const fromRadio = t('fromRadio') + (dflt ? ` (${POWER_LEVELS[dflt - 1]})` : '');
    const levels = POWER_LEVELS.map((p, i) => [i + 1, p]);
    return select((vfo && shown !== 0) ? levels : [[0, fromRadio], ...levels], shown, (v) => set(+v));
}

function channelEditor(ch, opts) {
    const box = el('div');

    function draw() {
        const p25 = ch.mode === 'P25';
        const nxdn = ch.mode === 'NXDN';
        const m17 = ch.mode === 'M17';
        const ysf = ch.mode === 'YSF';
        const dstar = ch.mode === 'D-STAR';
        const dmr = ch.mode === 'DMR';
        const analog = !dmr && !p25 && !nxdn && !m17 && !ysf && !dstar;
        const set = (k, redraw = false) => (v) => {
            ch[k] = v;
            opts.changed?.();
            if (redraw) {
                draw();
            }
        };
        const tones = (receive) => toneChoices(receive).map((v) => [v, v === '' ? t('none') : v]);
        const sections = [
            el('div', {class: 'section'}, el('h4', {}, t('secBasic')), el('div', {class: 'fields'},
                opts.vfo ? null : field(t('name'), nameInput(ch.name, 16, set('name')), {wide: true}),
                field(t('mode'), select(MODES.map((m) => [m, m]), ch.mode, set('mode', true))),
                field(t('power'), powerSelect(ch, opts.vfo, set('power'))),
                field(t('rxFreq'), valueInput(ch.rx, set('rx'), parseMhz, mhz)),
                field(t('txFreq'), valueInput(ch.tx, set('tx'), parseMhz, mhz)),
                check(t('rxOnly'), ch.rxOnly, set('rxOnly')),
                field(t('tot'), valueInput(ch.tot, set('tot'), (s) => {
                    const v = Number(s);
                    return (Number.isInteger(v) && v >= 0 && v <= 3825) ? Math.round(v / 15) * 15 : null;
                })),
            )),
            analog ? el('div', {class: 'section'}, el('h4', {}, t('secAnalog')), el('div', {class: 'fields'},
                field(t('rxTone'), select(tones(true), ch.rxTone, set('rxTone'))),
                field(t('txTone'), select(tones(false), ch.txTone, set('txTone'))),
                ch.mode === 'FM' ? field(t('bandwidth'), select([[0, t('narrow')], [1, t('wideBw')]], ch.wide ? 1 : 0,
                    (v) => set('wide')(v === '1'))) : null,
                field(t('squelch'), select([[0, t('fromRadio')], ...Array.from({length: 21}, (_, i) => [i + 1, (i * 5) + '%'])],
                    ch.squelch, (v) => set('squelch')(+v))),
            )) : el('div', {class: 'section'}, el('h4', {}, t(p25 ? 'secP25' : nxdn ? 'secNxdn' : m17 ? 'secM17' :
                ysf ? 'secYsf' : dstar ? 'secDstar' : 'secDmr')),
                el('div', {class: 'fields'},
                m17 ? field(t('can'), select([...Array(M17_CAN_MAX + 1).keys()].map((i) => [i, i]), ch.can,
                    (v) => set('can')(+v)), {help: 'helpCan'}) : null,
                m17 ? field(t('m17Dst'), el('span', {class: 'dim'}, t('m17DstAll')), {help: 'helpM17Dst'}) : null,
                nxdn ? field(t('ran'), select([...Array(NXDN_RAN_MAX + 1).keys()].map((i) => [i, i === 0 ? `0 (${t('ranAny')})` : i]),
                    ch.ran, (v) => set('ran')(+v)), {help: 'helpRan'}) : null,
                nxdn ? field(t('nxdnRate'), select([[0, t('nxdn48')], [1, t('nxdn96')]], ch.nxdn96 ? 1 : 0,
                    (v) => set('nxdn96')(v === '1')), {help: 'helpNxdnRate'}) : null,
                ysf ? field(t('dgid'), valueInput(ch.dgid, set('dgid'), intRange(0, YSF_DGID_MAX)),
                    {help: 'helpDgid'}) : null,
                ysf ? field(t('ysfVoice'), select([[0, t('ysfDn')], [1, t('ysfVw')]], ch.ysfVw ? 1 : 0,
                    (v) => set('ysfVw')(v === '1')), {help: 'helpYsfVoice'}) : null,
                dstar ? check(t('dstarViaRepeater'), ch.dstarRepeater, set('dstarRepeater'), 'helpDstarViaRepeater') : null,
                dstar ? field(t('dstarChannelRepeater'), select(dstarRepeaterOptions(), ch.dstarRepeaterNumber || 0,
                    (v) => set('dstarRepeaterNumber')(+v)), {help: 'helpDstarChannelRepeater'}) : null,
                (nxdn || m17 || ysf || dstar) ? null : p25 ? field(t('nac'), valueInput(ch.nac, set('nac'), (s) => {
                    const hex = s.trim().split(/\s/)[0];
                    const v = /^[0-9a-fA-F]{1,3}$/.test(hex) ? parseInt(hex, 16) : NaN;
                    return Number.isNaN(v) ? null : v;
                }, (v) => v.toString(16).toUpperCase().padStart(3, '0') + (v === P25_NAC_ANY ? ' (' + t('nacAny') + ')' : '')))
                    : field(t('colourCode'), select([...Array(16).keys()].map((i) => [i, i]), ch.colourCode, (v) => set('colourCode')(+v))),
                p25 ? check(t('p25Trunk'), ch.p25Trunk, set('p25Trunk'), 'helpP25Trunk') : null,
                !dmr ? null : field(t('timeslot'), select([[1, 'TS1'], [2, 'TS2']], ch.timeslot, (v) => set('timeslot')(+v))),
                (m17 || ysf || dstar) ? null : field(t(p25 ? 'talkgroup' : 'contact'), select([[0, t('none')], ...app.codeplug.contacts.map((c) => [c.index, `${c.name} · ${c.id}`])],
                    ch.contact, (v) => set('contact')(+v)), {wide: true}),
                (m17 || ysf || dstar) ? null : field(t('rxGroup'), select([[0, t('none')], ...app.codeplug.rxGroups.map((g) => [g.number, g.name])],
                    ch.rxGroup, (v) => set('rxGroup')(+v)), {wide: true}),
                !dmr ? null : field(t('channelDmrId'), valueInput(ch.dmrId || '', (v) => set('dmrId')(v || 0),
                    (s) => (s === '' ? 0 : intRange(1, 16777215)(s)), (v) => v || ''), {wide: true}),
                !dmr ? null : check(t('forceDmo'), ch.forceDmo, set('forceDmo')),
                !dmr ? null : field(t('taTx1'), select(TA_TX.map((v, i) => [i, v]), ch.taTx1, (v) => set('taTx1')(+v)),
                    {help: 'helpTaTx'}),
                !dmr ? null : field(t('taTx2'), select(TA_TX.map((v, i) => [i, v]), ch.taTx2, (v) => set('taTx2')(+v)),
                    {help: 'helpTaTx'}),
            )),
            el('div', {class: 'section'}, el('h4', {}, t('secOther')), el('div', {class: 'fields'},
                field(t('step'), select(STEPS_HZ.map((s) => [s, ((s === 8333) ? '8.33' : (s / 1000)) + ' kHz']), ch.step, (v) => set('step')(+v))),
                el('div'),
                check(t('beep'), ch.beep, set('beep')),
                check(t('eco'), ch.eco, set('eco')),
                opts.vfo ? null : check(t('zoneSkip'), ch.zoneSkip, set('zoneSkip')),
                opts.vfo ? null : check(t('allSkip'), ch.allSkip, set('allSkip')),
                check(t('vox'), ch.vox, set('vox')),
                field(t('aprsConfig'), select([[0, t('none')], ...app.codeplug.aprsConfigs.map((c) => [c.index, c.name])],
                    ch.aprs, (v) => set('aprs')(+v)), {wide: true, help: 'helpChannelAprs'}),
                opts.vfo ? null : field(t('latitude'), valueInput(ch.latitude, set('latitude'), parseDegrees(90), showDegrees),
                    {help: 'helpChannelPlace'}),
                opts.vfo ? null : field(t('longitude'), valueInput(ch.longitude, set('longitude'), parseDegrees(180), showDegrees),
                    {help: 'helpChannelPlace'}),
                opts.vfo ? null : check(t('useLocation'), ch.useLocation, set('useLocation'), 'helpUseLocation'),
            )),
        ];
        box.replaceChildren(...sections);
    }

    draw();
    return box;
}

/* ---- channels ---- */

// Rows ticked to delete many at once: a box per row, one in the header for all the rows shown, and a button that
// deletes the ticked ones after asking. items(): all of them, shown(): those the filter shows, remove(list): deletes
// them, redraw(): the rows drawn again
export function bulkDelete({items, shown, remove, redraw}) {
    const ticked = new Set();
    const all = el('input', {type: 'checkbox', title: t('tickAll')});
    const del = button(t('deleteTicked'), 'trash', () => {
        const list = [...ticked];
        if (list.length && confirm(t('deleteTickedAsk').replace('{n}', list.length))) {
            remove(list);
            ticked.clear();
            redraw();
        }
    }, 'danger');
    function update() {
        const present = new Set(items());
        for (const x of ticked) {
            if (!present.has(x)) {
                ticked.delete(x);
            }
        }
        const list = shown();
        const n = list.filter((x) => ticked.has(x)).length;
        all.checked = list.length > 0 && n === list.length;
        all.indeterminate = n > 0 && n < list.length;
        del.hidden = !ticked.size;
        del.lastChild.textContent = `${t('deleteTicked')} (${ticked.size})`;
    }
    all.addEventListener('change', () => {
        for (const x of shown()) {
            if (all.checked) {
                ticked.add(x);
            } else {
                ticked.delete(x);
            }
        }
        redraw();
    });
    const tick = (item) => {
        const box = el('input', {type: 'checkbox', checked: ticked.has(item)});
        box.addEventListener('click', (e) => e.stopPropagation());
        box.addEventListener('change', () => {
            if (box.checked) {
                ticked.add(item);
            } else {
                ticked.delete(item);
            }
            update();
        });
        return el('td', {class: 'check-cell', onclick: (e) => e.stopPropagation()}, box);
    };
    return {head: el('th', {class: 'check-cell'}, all), tick, button: del, update};
}

// Channels deleted, and taken out of the zones
function removeChannels(list) {
    const gone = new Set(list);
    const numbers = new Set(list.map((c) => c.number));
    app.codeplug.channels = app.codeplug.channels.filter((c) => !gone.has(c));
    for (const z of app.codeplug.zones) {
        z.channels = z.channels.filter((n) => !numbers.has(n));
    }
}

// Contacts deleted, and taken out of the TG lists, the channels and the VFOs
export function removeContacts(list) {
    const gone = new Set(list);
    const indexes = new Set(list.map((c) => c.index));
    app.codeplug.contacts = app.codeplug.contacts.filter((c) => !gone.has(c));
    for (const g of app.codeplug.rxGroups) {
        g.contacts = g.contacts.filter((i) => !indexes.has(i));
    }
    for (const ch of [...app.codeplug.channels, ...app.codeplug.vfos]) {
        if (indexes.has(ch.contact)) {
            ch.contact = 0;
        }
    }
}

export function viewChannels(main) {
    let filter = '';
    let shown = [];
    const [search] = searchBox((f) => {
        filter = f;
        fill();
    });
    const body = el('tbody');
    const drawer = el('div', {class: 'card drawer'});

    function summaryTone(ch) {
        if (ch.mode === 'DMR') {
            return `CC${ch.colourCode} · TS${ch.timeslot}`;
        }
        if (ch.mode === 'P25') {
            return 'NAC' + ch.nac.toString(16).toUpperCase().padStart(3, '0');
        }
        if (ch.mode === 'NXDN') {
            return 'RAN' + ch.ran;
        }
        if (ch.mode === 'M17') {
            return 'CAN' + ch.can;
        }
        if (ch.mode === 'YSF') {
            return 'DG-ID ' + ch.dgid;
        }
        if (ch.mode === 'D-STAR') {
            const d = app.codeplug.dstar;
            const r = app.codeplug.dstarRepeaters[(ch.dstarRepeaterNumber || 0) - 1];
            return !ch.dstarRepeater ? 'DIRECT' : DL.repeaterUsable(r) ? `RPT ${r.call} ${r.module}` :
                `RPT ${d.repeater || '?'} ${d.module || '?'}`;
        }
        return [ch.rxTone, ch.txTone].some((x) => x) ? `${ch.rxTone || '—'} / ${ch.txTone || '—'}` : '';
    }

    function row(ch) {
        const tr = el('tr', {class: ch === app.selectedChannel ? 'selected' : '', onclick: () => {
            app.selectedChannel = ch;
            body.querySelectorAll('tr').forEach((r) => r.classList.remove('selected'));
            tr.classList.add('selected');
            openDrawer();
        }},
        bulk.tick(ch),
        el('td', {class: 'num'}, ch.number),
        el('td', {class: 'name'}, ch.name),
        el('td', {}, el('span', {class: 'pill ' + ch.mode}, ch.mode)),
        el('td', {class: 'mono'}, mhz(ch.rx)),
        el('td', {class: 'mono dim'}, ch.tx === ch.rx ? '' : mhz(ch.tx)),
        el('td', {class: 'dim'}, summaryTone(ch)),
        el('td', {class: 'dim'}, ['DMR', 'P25', 'NXDN'].includes(ch.mode) ? (contactName(ch.contact) || rxGroupName(ch.rxGroup)) : ''),
        el('td', {class: 'dim'}, ch.power ? POWER_LEVELS[ch.power - 1] : ''),
        el('td', {},
            ch.rxOnly ? el('span', {class: 'tag'}, t('rxOnly')) : null,
            (ch.mode === 'P25' && ch.p25Trunk) ? el('span', {class: 'tag'}, t('p25Trunk')) : null,
            (ch.mode === 'NXDN' && ch.nxdn96) ? el('span', {class: 'tag'}, 'NXDN96') : null,
            (ch.mode === 'YSF' && ch.ysfVw) ? el('span', {class: 'tag'}, 'VW') : null,
            (ch.mode === 'FM' && ch.wide) ? el('span', {class: 'tag'}, '25k') : null));
        ch.row = tr;
        return tr;
    }

    function fill() {
        shown = app.codeplug.channels.filter((c) => !filter || c.name.toLowerCase().includes(filter) ||
            mhz(c.rx).includes(filter));
        body.replaceChildren(...shown.map(row));
        if (!shown.length) {
            body.append(el('tr', {}, el('td', {colspan: 10, class: 'empty'}, '—')));
        }
        bulk.update();
    }

    const bulk = bulkDelete({
        items: () => app.codeplug.channels,
        shown: () => shown,
        remove: (list) => {
            removeChannels(list);
            if (list.includes(app.selectedChannel)) {
                app.selectedChannel = null;
            }
        },
        redraw: () => {
            counts();
            fill();
            openDrawer();
        },
    });

    function refreshRow() {
        if (app.selectedChannel?.row) {
            const fresh = row(app.selectedChannel);
            fresh.classList.add('selected');
            app.selectedChannel.row.replaceWith(fresh);
            app.selectedChannel.row = fresh;
        }
    }

    function openDrawer() {
        const ch = app.selectedChannel;
        if (!ch || !app.codeplug.channels.includes(ch)) {
            drawer.replaceChildren(el('div', {class: 'empty'}, t('pickChannel')));
            return;
        }
        drawer.replaceChildren(
            el('div', {class: 'drawer-head'},
                el('span', {class: 'pill ' + ch.mode}, ch.mode),
                el('h3', {}, `${ch.number}. ${ch.name}`),
                iconButton('copy', t('duplicate'), () => {
                    const n = app.codeplug.freeChannelNumber();
                    if (!n) {
                        return;
                    }
                    const copy = {...ch, number: n, raw: ch.raw ? Uint8Array.from(ch.raw) : null, row: null};
                    app.codeplug.channels.push(copy);
                    app.codeplug.channels.sort((a, b) => a.number - b.number);
                    app.selectedChannel = copy;
                    counts();
                    fill();
                    openDrawer();
                }),
                iconButton('trash', t('deleteChannel'), () => {
                    removeChannels([ch]);
                    app.selectedChannel = null;
                    counts();
                    fill();
                    openDrawer();
                }, 'danger')),
            channelEditor(ch, {changed: () => {
                refreshRow();
                drawer.querySelector('.drawer-head h3').textContent = `${ch.number}. ${ch.name}`;
                const pill = drawer.querySelector('.drawer-head .pill');
                pill.className = 'pill ' + ch.mode;
                pill.textContent = ch.mode;
            }}));
    }

    main.append(
        pageHead(t('channels'),
            el('span', {class: 'spacer'}),
            bulk.button,
            search,
            button(t('add'), 'plus', () => {
                const n = app.codeplug.freeChannelNumber();
                if (!n) {
                    return;
                }
                const ch = Codeplug.newChannel(n);
                if (app.codeplug.settings.valid) { // a new channel starts with the radio's default power, then its own
                    ch.power = Math.min(app.codeplug.settings.get('txPower'), POWER_LEVELS.length - 1) + 1;
                }
                app.codeplug.channels.push(ch);
                app.codeplug.channels.sort((a, b) => a.number - b.number);
                app.selectedChannel = ch;
                counts();
                fill();
                openDrawer();
                ch.row?.scrollIntoView({block: 'nearest'});
            }, 'primary')),
        el('div', {class: 'work'},
            el('div', {class: 'card', style: 'flex:1;min-width:0'},
                el('div', {class: 'table-wrap'},
                    el('table', {class: 'grid'},
                        el('thead', {}, el('tr', {}, bulk.head, ['number', 'name', 'mode', 'rxFreq', 'txFreq', 'tone',
                            'contactOrList', 'power', 'flags'].map((k) => el('th', {}, t(k))))),
                        body))),
            drawer));
    fill();
    openDrawer();
}

/* ---- VFOs ---- */

export function viewVfo(main) {
    const pick = el('div', {class: 'items'});
    const editor = el('div', {class: 'card drawer', style: 'width:auto;flex:1;max-width:560px'});

    function draw() {
        pick.replaceChildren(...app.codeplug.vfos.map((v, i) => el('div', {
            class: 'item' + (i === app.selectedVfo ? ' selected' : ''),
            onclick: () => {
                app.selectedVfo = i;
                draw();
            },
        }, el('span', {class: 'pill ' + v.mode}, v.mode), t(i ? 'vfoB' : 'vfoA'), el('span', {class: 'sub'}, mhz(v.rx)))));
        const v = app.codeplug.vfos[app.selectedVfo];
        editor.replaceChildren(
            el('div', {class: 'drawer-head'}, el('h3', {}, t(app.selectedVfo ? 'vfoB' : 'vfoA'))),
            channelEditor(v, {vfo: true, changed: () => {
                const item = pick.children[app.selectedVfo];
                item.querySelector('.pill').className = 'pill ' + v.mode;
                item.querySelector('.pill').textContent = v.mode;
                item.querySelector('.sub').textContent = mhz(v.rx);
            }}));
    }

    main.append(pageHead(t('vfo')),
        el('div', {class: 'work'},
            el('div', {class: 'card', style: 'width:260px;flex:none'}, pick),
            editor));
    draw();
}

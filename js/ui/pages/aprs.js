// The APRS configurations page

import {APRS_CONFIGS_MAX, aprsSymbolChoices, aprsSymbolOf, newAprsConfig} from '../../codeplug/codeplug.js';
import {t} from '../../i18n.js';
import {button, check, el, field, iconButton, mhz, pageHead, parseTxMhz, select, toast, valueInput} from '../dom.js';
import {app, counts} from '../state.js';

/* ---- APRS configurations ---- */

// Decimal degrees: '' none (null)
export function parseDegrees(max) {
    return (s) => {
        if (s === '' || Number(s.replace(',', '.')) === 0) {
            return null;
        }
        const v = Number(s.replace(',', '.'));
        return (Number.isFinite(v) && Math.abs(v) <= max) ? Math.round(v * 10000) / 10000 : null;
    };
}

export const showDegrees = (v) => ((v === null || v === undefined) ? '' : String(v));

// Letters, digits and signs, at most max characters
function asciiInput(value, max, onChange, upper = true) {
    const input = el('input', {value, maxLength: max, spellcheck: false});
    input.addEventListener('change', () => {
        let v = input.value.replace(/[^\x20-\x7E]/g, '').slice(0, max);
        v = upper ? v.toUpperCase() : v;
        input.value = v;
        onChange(v);
    });
    return input;
}

export function viewAprs(main) {
    let selected = null;
    const body = el('tbody');
    const drawer = el('div', {class: 'card drawer'});
    const touched = () => {
        app.codeplug.aprsDirty = true;
    };
    const path = (c) => [c.via1 && `${c.via1}-${c.via1Ssid}`, c.via2 && `${c.via2}-${c.via2Ssid}`].filter(Boolean).join(',');

    function row(c) {
        const tr = el('tr', {class: c === selected ? 'selected' : '', onclick: () => {
            selected = c;
            body.querySelectorAll('tr').forEach((r) => r.classList.remove('selected'));
            tr.classList.add('selected');
            openDrawer();
        }},
        el('td', {class: 'num'}, c.index),
        el('td', {class: 'name'}, c.name),
        el('td', {class: 'mono'}, `${app.codeplug.general.callsign || '—'}-${c.ssid}`),
        el('td', {class: 'mono dim'}, path(c)),
        el('td', {class: 'mono'}, (c.iconTable ? '\\' : '/') + String.fromCharCode(c.icon + 33)),
        el('td', {class: 'dim'}, c.comment),
        el('td', {class: 'dim'}, app.codeplug.channels.filter((ch) => ch.aprs === c.index).length || ''));
        c.row = tr;
        return tr;
    }

    function fill() {
        body.replaceChildren(...app.codeplug.aprsConfigs.map(row));
        if (!app.codeplug.aprsConfigs.length) {
            body.append(el('tr', {}, el('td', {colspan: 7, class: 'empty'}, '—')));
        }
    }

    function openDrawer() {
        const c = selected;
        if (!c || !app.codeplug.aprsConfigs.includes(c)) {
            drawer.replaceChildren(el('div', {class: 'empty'}, t('pickItem')));
            return;
        }
        const set = (k, redraw = false) => (v) => {
            c[k] = v;
            touched();
            const fresh = row(c);
            fresh.classList.add('selected');
            c.row.replaceWith(fresh);
            drawer.querySelector('h3').textContent = c.name;
            if (redraw) {
                openDrawer();
            }
        };
        const ssids = Array.from({length: 16}, (_, i) => [i, i]);
        drawer.replaceChildren(
            el('div', {class: 'drawer-head'}, el('h3', {}, c.name),
                iconButton('trash', t('delete'), () => {
                    app.codeplug.aprsConfigs = app.codeplug.aprsConfigs.filter((x) => x !== c);
                    for (const ch of [...app.codeplug.channels, ...app.codeplug.vfos]) {
                        if (ch.aprs === c.index) {
                            ch.aprs = 0;
                        }
                    }
                    touched();
                    selected = null;
                    counts();
                    fill();
                    openDrawer();
                }, 'danger')),
            el('div', {class: 'section'}, el('h4', {}, t('secBasic')), el('div', {class: 'fields'},
                field(t('name'), asciiInput(c.name, 8, set('name')), {help: 'helpAprsName'}),
                field(t('ssid'), select(ssids, c.ssid, (v) => set('ssid')(+v)), {help: 'helpSsid'}),
                field(t('via1'), asciiInput(c.via1, 6, set('via1')), {help: 'helpVia1'}),
                field('SSID', select(ssids, c.via1Ssid, (v) => set('via1Ssid')(+v)), {help: 'helpViaSsid'}),
                field(t('via2'), asciiInput(c.via2, 6, set('via2')), {help: 'helpVia2'}),
                field('SSID', select(ssids, c.via2Ssid, (v) => set('via2Ssid')(+v)), {help: 'helpViaSsid'}),
                field(t('iconTable'), select([[0, t('iconPrimary')], [1, t('iconAlternate')]], c.iconTable,
                    (v) => set('iconTable')(+v)), {help: 'helpIconTable'}),
                field(t('aprsIcon'), select(aprsSymbolChoices(), aprsSymbolOf(c),
                    (v) => set('icon')(Math.max(0, Math.min(93, (v || '!').charCodeAt(0) - 33)))),
                    {help: 'helpAprsIcon'}),
                field(t('comment'), asciiInput(c.comment, 24, set('comment'), false), {wide: true, help: 'helpComment'}),
                field(t('baud'), select([[0, '1200'], [1, '300']], c.baud300 ? 1 : 0, (v) => set('baud300')(v === '1')),
                    {help: 'helpBaud'}),
                field(t('beaconFreq'), valueInput(c.txFrequency, set('txFrequency'),
                    (s) => (s === '' ? 0 : parseTxMhz(s)), (v) => (v ? mhz(v) : '')), {help: 'helpBeaconFreq'}),
                check(t('transmitQsy'), c.qsy, set('qsy'), 'helpTransmitQsy'),
            )),
            el('div', {class: 'section'}, el('h4', {}, t('aprsPosition')), el('div', {class: 'fields'},
                check(t('usePosition'), c.usePosition, set('usePosition', true), 'helpUsePosition'),
                field(t('ambiguity'), select([...Array(8).keys()].map((i) => [i, i]), c.ambiguity,
                    (v) => set('ambiguity')(+v)), {help: 'helpAmbiguity'}),
                c.usePosition ? field(t('latitude'), valueInput(c.latitude, set('latitude'), parseDegrees(90), showDegrees),
                    {help: 'helpLatitude'}) : null,
                c.usePosition ? field(t('longitude'), valueInput(c.longitude, set('longitude'), parseDegrees(180), showDegrees),
                    {help: 'helpLongitude'}) : null,
            )));
    }

    main.append(
        pageHead(t('aprsConfigs'), el('span', {class: 'spacer'}),
            button(t('add'), 'plus', () => {
                const used = new Set(app.codeplug.aprsConfigs.map((c) => c.index));
                const index = [...Array(APRS_CONFIGS_MAX).keys()].map((i) => i + 1).find((i) => !used.has(i));
                if (!index) {
                    toast(t('aprsFull'));
                    return;
                }
                const c = {...newAprsConfig('APRS' + index), index};
                app.codeplug.aprsConfigs.push(c);
                app.codeplug.aprsConfigs.sort((a, b) => a.index - b.index);
                touched();
                selected = c;
                counts();
                fill();
                openDrawer();
            }, 'primary')),
        el('p', {class: 'muted'}, t('aprsHelp')),
        el('div', {class: 'work'},
            el('div', {class: 'card', style: 'flex:1;min-width:0'},
                el('div', {class: 'table-wrap'},
                    el('table', {class: 'grid'},
                        el('thead', {}, el('tr', {}, [t('number'), t('name'), t('ssid'), 'Via', t('aprsIcon'), t('comment'),
                            t('channels')].map((k) => el('th', {}, k)))),
                        body))),
            drawer));
    fill();
    openDrawer();
}

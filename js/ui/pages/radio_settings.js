// The radio settings page: the radio's own menus

import {POWER_LEVELS} from '../../codeplug/codeplug.js';
import {GROUPS} from '../../codeplug/settings.js';
import {localText, t} from '../../i18n.js';
import {button, el, intRange, pageHead, select, toast, valueInput} from '../dom.js';
import {languageChoices} from './languages.js';
import {app, render} from '../state.js';

/* ---- the radio's own settings (its menus) ---- */

let settingsGroup = GROUPS[0].key; // the group the Radio settings page shows

const label = (x) => (Array.isArray(x) ? localText({en: x[0], zh: x[1], es: x[2]}) : x); // [en, zh, es]

// A setting's value as the page shows it
export function settingText(item, v) {
    if (item.c) {
        const c = item.c.find(([x]) => x === v);
        return c ? label(c.slice(1)) : String(v);
    }
    return String(item.f ? label(item.f(v)) : v);
}

export function viewRadioSettings(main) {
    const s = app.codeplug.settings;
    // one group at a time, chosen in the page head
    const seg = el('span', {class: 'sms-seg'},
        ...GROUPS.map((g) => el('button', {class: settingsGroup === g.key ? 'on' : '', onclick: () => {
            settingsGroup = g.key;
            render();
        }}, localText(g))));
    main.append(pageHead(t('radioSettings'), s.valid ? seg : null));
    if (!s.valid) {
        main.append(el('div', {class: 'card empty'}, t('settingsInvalid')));
        return;
    }
    const grid = el('div', {class: 'settings-page'});
    const controls = [];

    function control(item) {
        const value = s.get(item.id);
        if (item.language) { // a code: English or a language file in the radio (the Languages page)
            return select(languageChoices(value), value, (v) => change(item, v));
        }
        if (item.c) {
            return select(item.c.map(([v]) => [v, settingText(item, v)]), value, (v) => change(item, +v));
        }
        if (item.input || !item.f) {
            const [lo, hi] = item.n;
            return valueInput(value, (v) => change(item, v), intRange(lo, hi));
        }
        const [lo, hi] = item.n;
        const options = [];
        for (let v = lo; v <= hi; v++) {
            options.push([v, settingText(item, v)]);
        }
        return select(options, value, (v) => change(item, +v));
    }

    function change(item, v) {
        s.set(item.id, v);
        refresh();
    }

    function refresh() { // what applies depends on other settings; the minimum brightness may have moved
        for (const {item, row, box} of controls) {
            const ok = s.applies(item);
            row.classList.toggle('na', !ok);
            box.replaceChildren(ok ? control(item) : el('span', {class: 'na-text'}, t('na')));
            if (ok && item.id === 'txPower') { // the default power into every channel and both VFOs
                box.append(button(t('applyToAll'), null, () => {
                    const level = s.get('txPower') + 1;
                    const label = POWER_LEVELS[level - 1];
                    if (!confirm(`${t('applyToAllAsk')} ${label}?`)) {
                        return;
                    }
                    app.codeplug.channels.forEach((ch) => (ch.power = level));
                    app.codeplug.vfos.forEach((v) => (v.power = level));
                    toast(`${t('applyToAllDone')} ${label}: ${app.codeplug.channels.length} ${t('channels')} + VFO A / B`);
                }, 'ghost'));
            }
        }
    }

    for (const g of GROUPS.filter((x) => x.key === settingsGroup)) {
        const rows = el('div', {class: 'set-rows'});
        for (const item of g.items) {
            const box = el('div', {class: 'set-control'});
            const row = el('div', {class: 'set-row'}, el('label', {}, localText(item)), box);
            controls.push({item, row, box});
            rows.append(row);
        }
        grid.append(el('div', {class: 'card set-card'}, el('div', {class: 'card-head'}, el('h3', {}, localText(g))), rows));
    }
    main.append(el('div', {class: 'settings-scroll'}, grid));
    refresh();
}

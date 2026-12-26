// The zones and TG lists pages: the list, the members, the candidates

import * as L from '../../codeplug/layout.js';
import * as TG from '../../codeplug/tg_more.js';
import {t} from '../../i18n.js';
import {el, field, iconButton, mhz, nameInput, pageHead, searchBox, toast} from '../dom.js';
import {app, counts} from '../state.js';

/* ---- zones / TG lists: the list, the members, the candidates ---- */

function viewMembers(main, opts) {
    let selected = opts.items()[0] ?? null;
    let filter = '';
    const left = el('div', {class: 'items'});
    const members = el('div', {class: 'items'});
    const candidates = el('div', {class: 'items'});
    const nameBox = el('div', {class: 'name-edit'});
    const memberCount = el('span', {class: 'count'});
    const [search] = searchBox((f) => {
        filter = f;
        draw();
    });

    function move(items, i, d) {
        const j = i + d;
        if (j >= 0 && j < items.length) {
            [items[i], items[j]] = [items[j], items[i]];
        }
    }

    function draw() {
        counts();
        left.replaceChildren(...opts.items().map((item, i) => el('div', {
            class: 'item' + (item === selected ? ' selected' : ''),
            onclick: () => {
                selected = item;
                draw();
            },
        }, el('span', {class: 'n'}, i + 1), item.name, el('span', {class: 'sub'}, opts.members(item).length))));
        nameBox.replaceChildren();
        members.replaceChildren();
        candidates.replaceChildren();
        memberCount.textContent = '';
        if (!selected) {
            nameBox.append(el('div', {class: 'empty', style: 'padding:12px'}, t('pickItem')));
            return;
        }
        nameBox.append(field(t('name'), nameInput(selected.name, 16, (v) => {
            selected.name = v;
            draw();
        })));
        const list = opts.members(selected);
        memberCount.textContent = `${list.length} / ${opts.max}`;
        list.forEach((m, i) => members.append(el('div', {class: 'item'},
            el('span', {class: 'n'}, i + 1), opts.label(m),
            el('span', {class: 'sub'}, opts.sub(m)),
            el('span', {class: 'acts'},
                iconButton('up', t('up'), (e) => {
                    e.stopPropagation();
                    move(list, i, -1);
                    draw();
                }),
                iconButton('down', t('down'), (e) => {
                    e.stopPropagation();
                    move(list, i, 1);
                    draw();
                }),
                iconButton('x', t('delete'), (e) => {
                    e.stopPropagation();
                    list.splice(i, 1);
                    draw();
                }, 'danger')))));
        for (const c of opts.candidates()) {
            const label = opts.label(c);
            if (!list.includes(c) && (!filter || label.toLowerCase().includes(filter))) {
                candidates.append(el('div', {class: 'item', onclick: () => {
                    if (list.length >= opts.max) {
                        toast(opts.fullText);
                        return;
                    }
                    list.push(c);
                    draw();
                }}, el('span', {class: 'add'}, '+'), label, el('span', {class: 'sub'}, opts.sub(c))));
            }
        }
    }

    main.append(
        pageHead(opts.title),
        el('div', {class: 'columns'},
            el('div', {class: 'card'},
                el('div', {class: 'card-head'}, el('h3', {}, opts.title),
                    iconButton('plus', t('add'), () => {
                        const item = opts.add();
                        if (item) {
                            selected = item;
                            draw();
                        }
                    }),
                    iconButton('up', t('up'), () => {
                        move(opts.items(), opts.items().indexOf(selected), -1);
                        draw();
                    }),
                    iconButton('down', t('down'), () => {
                        move(opts.items(), opts.items().indexOf(selected), 1);
                        draw();
                    }),
                    iconButton('trash', t('delete'), () => {
                        if (selected) {
                            opts.remove(selected);
                            selected = opts.items()[0] ?? null;
                            draw();
                        }
                    }, 'danger')),
                left),
            el('div', {class: 'card'}, nameBox,
                el('div', {class: 'card-head'}, el('h3', {}, opts.membersTitle, ' ', memberCount)),
                members),
            el('div', {class: 'card'},
                el('div', {class: 'card-head'}, el('h3', {}, t('available')), search),
                candidates)));
    draw();
}

export function viewZones(main) {
    const byNumber = new Map(app.codeplug.channels.map((c) => [c.number, c]));
    viewMembers(main, {
        title: t('zones'),
        items: () => app.codeplug.zones,
        members: (z) => z.channels,
        candidates: () => app.codeplug.channels.map((c) => c.number),
        label: (n) => byNumber.get(n)?.name ?? `#${n}`,
        sub: (n) => (byNumber.get(n) ? mhz(byNumber.get(n).rx) : ''),
        max: app.codeplug.channelsPerZone,
        fullText: t('zoneFull'),
        membersTitle: t('channelsInZone'),
        add: () => {
            if (app.codeplug.zones.length >= L.ZONES_MAX) {
                return null;
            }
            const z = {name: 'Zone ' + (app.codeplug.zones.length + 1), channels: []};
            app.codeplug.zones.push(z);
            return z;
        },
        remove: (z) => {
            app.codeplug.zones = app.codeplug.zones.filter((x) => x !== z);
        },
    });
}

export function viewRxGroups(main) {
    const byIndex = new Map(app.codeplug.contacts.map((c) => [c.index, c]));
    viewMembers(main, {
        title: t('rxGroups'),
        items: () => app.codeplug.rxGroups,
        members: (g) => g.contacts,
        candidates: () => app.codeplug.contacts.filter((c) => c.callType === 'group').map((c) => c.index),
        label: (i) => byIndex.get(i)?.name ?? `#${i}`,
        sub: (i) => byIndex.get(i)?.id ?? '',
        max: TG.MAX,
        fullText: t('listFull'),
        membersTitle: t('contactsInList'),
        add: () => {
            const n = app.codeplug.freeRxGroupNumber();
            if (!n) {
                return null;
            }
            const g = {number: n, name: 'TG list ' + n, contacts: []};
            app.codeplug.rxGroups.push(g);
            return g;
        },
        remove: (g) => {
            app.codeplug.rxGroups = app.codeplug.rxGroups.filter((x) => x !== g);
            for (const ch of [...app.codeplug.channels, ...app.codeplug.vfos]) {
                if (ch.rxGroup === g.number) {
                    ch.rxGroup = 0;
                }
            }
        },
    });
}

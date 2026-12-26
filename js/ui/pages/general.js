// The general page

import * as BOOT from '../../codeplug/boot_image.js';
import * as UT from '../../codeplug/user_tones.js';
import * as DL from '../../codeplug/dstar_lists.js';
import {t} from '../../i18n.js';
import {VERSION} from '../../version.js';
import {button, check, el, field, iconButton, intRange, nameInput, pageHead, pickFiles, select, toast, valueInput} from '../dom.js';
import {app, buildTime, checkUnsaved, firmwareRelease} from '../state.js';

/* ---- general ---- */

let bootSourceImage = null;
let bootFitMode = 'cover';
let bootDither = true;

function bootImageCard() {
    const canvas = el('canvas', {class: 'theme-screen', width: BOOT.BOOT_WIDTH, height: BOOT.BOOT_HEIGHT,
        style: 'width:180px;height:240px;border-radius:8px;border:1px solid var(--border);display:block;margin:8px 0'});
    const tag = el('span', {class: 'tag', style: 'margin-left:8px'});
    const presetBtn = button(t('bootImagePresetLogo'), null, () => {
        bootSourceImage = null;
        app.codeplug.bootImage = BOOT.buildDefaultBlock();
        app.codeplug.bootImageDirty = true;
        if (app.codeplug.settings.valid && !app.codeplug.settings.get('bootScreen')) {
            app.codeplug.settings.set('bootScreen', 1);
        }
        refreshPreview();
    }, 'ghost');
    const resetBtn = button(t('bootImageDefault'), null, () => {
        bootSourceImage = null;
        app.codeplug.bootImage = null;
        app.codeplug.bootImageDirty = true;
        refreshPreview();
    }, 'ghost');

    function recomputeFromSource() {
        if (!bootSourceImage) {
            return;
        }
        app.codeplug.bootImage = BOOT.convertImageElementToBlock(bootSourceImage, {fit: bootFitMode, dither: bootDither});
        app.codeplug.bootImageDirty = true;
        if (app.codeplug.settings.valid && !app.codeplug.settings.get('bootScreen')) {
            app.codeplug.settings.set('bootScreen', 1);
        }
        refreshPreview();
        checkUnsaved(); // also when a picture is decoded after a wait
    }

    function refreshPreview() {
        if (app.codeplug.bootImage) {
            BOOT.renderBlockToCanvas(app.codeplug.bootImage, canvas);
        } else {
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#07131F';
            ctx.fillRect(0, 0, BOOT.BOOT_WIDTH, BOOT.BOOT_HEIGHT);
            ctx.fillStyle = '#8FB0C9';
            ctx.textAlign = 'center';
            ctx.font = '13px system-ui, sans-serif';
            ctx.fillText(t('bootImageBuiltinTag'), BOOT.BOOT_WIDTH / 2, BOOT.BOOT_HEIGHT / 2);
        }
        tag.textContent = app.codeplug.bootImage ? t('bootImageCustomTag') : t('bootImageBuiltinTag');
        resetBtn.disabled = !app.codeplug.bootImage;
    }

    function chooseImage([file]) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            bootSourceImage = img;
            recomputeFromSource();
            toast(t('bootImageLoaded'));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            toast(t('bootImageBad'));
        };
        img.src = url;
    }

    const fitSelect = select([['cover', t('bootImageCover')], ['contain', t('bootImageContain')]], bootFitMode, (v) => {
        bootFitMode = v;
        recomputeFromSource();
    });
    const ditherCheck = check(t('bootImageDither'), bootDither, (v) => {
        bootDither = v;
        recomputeFromSource();
    });

    refreshPreview();

    return el('div', {class: 'card form-card'},
        el('h3', {class: 'card-title'}, t('bootImageTitle'), tag),
        el('p', {class: 'muted'}, t('bootImageIntro')),
        canvas,
        el('div', {class: 'fields'},
            field(t('bootImageFit'), fitSelect),
            ditherCheck),
        el('div', {class: 'id-sources', style: 'margin-top:8px'},
            button(t('bootImageChoose'), 'open', () => pickFiles({accept: 'image/*'}, chooseImage), 'primary'),
            presetBtn,
            resetBtn));
}

// D-STAR's text fields: ASCII only, at most n characters (callsigns in capitals)
function asciiInput(value, n, onChange, upper = true) {
    const input = el('input', {value, spellcheck: false, maxlength: n});
    input.addEventListener('change', () => {
        let v = input.value.replace(/[^ -~]/g, '').slice(0, n);
        v = upper ? v.toUpperCase() : v;
        input.value = v;
        onChange(v);
    });
    return input;
}

// The D-STAR settings (a custom data block): the repeater or hotspot that channels marked "via repeater" go through
// (RPT1 its callsign + module, RPT2 + G), MY2, YOUR (empty: CQCQCQ), the slow data's message
function dstarCard() {
    const d = app.codeplug.dstar;
    const modules = [['', t('none')], ...'ABCDE'.split('').map((m) => [m, m])];
    return el('div', {class: 'card form-card'},
        el('h3', {class: 'card-title'}, 'D-STAR'),
        el('div', {class: 'fields'},
            field(t('dstarRepeater'), asciiInput(d.repeater, 7, (v) => (d.repeater = v.trim())), {help: 'helpDstarRepeater'}),
            field(t('dstarModule'), select(modules, d.module, (v) => (d.module = v))),
            field('MY2', asciiInput(d.my2, 4, (v) => (d.my2 = v.trim()))),
            field('YOUR', asciiInput(d.your, 8, (v) => (d.your = v.replace(/ +$/, ''))), {help: 'helpDstarYour'}),
            field(t('dstarMessage'), asciiInput(d.message, 20, (v) => (d.message = v.replace(/ +$/, '')), false))));
}

// D-STAR repeaters (a custom data block, OpenDMR #592): numbered places a D-STAR channel chooses from (Channels: its
// repeater); the rows filled so far and one empty to add. A place keeps its number: emptied, the channels choosing it
// go through the D-STAR settings' repeater
// An input of the D-STAR tables, as wide as its text
function narrow(input, em) {
    input.style.width = em + 'em';
    return input;
}

function dstarRepeatersCard() {
    const list = app.codeplug.dstarRepeaters;
    const modules = [['', '—'], ...'ABCDE'.split('').map((m) => [m, m])];
    const body = el('tbody');
    const fill = () => {
        let last = -1;
        list.forEach((r, i) => (r.call || r.module) && (last = i));
        body.replaceChildren(...list.slice(0, Math.min(DL.REPEATERS_MAX, last + 2)).map((r, i) => el('tr', {},
            el('td', {class: 'dim'}, String(i + 1)),
            el('td', {}, narrow(asciiInput(r.call, 7, (v) => {
                r.call = v.trim();
                fill();
            }), 7)),
            el('td', {}, select(modules, r.module, (v) => {
                r.module = v;
                fill();
            })))));
    };
    fill();
    return el('div', {class: 'card form-card'},
        el('h3', {class: 'card-title'}, t('dstarRepeaters')),
        el('p', {class: 'muted'}, t('helpDstarRepeaters')),
        el('div', {class: 'table-wrap'}, el('table', {class: 'grid'},
            el('thead', {}, el('tr', {}, ['#', t('dstarRepeater'), t('dstarModule')].map((k) => el('th', {}, k)))),
            body)));
}

// D-STAR contacts (a custom data block, OpenDMR #524): a name and a YOUR each, picked on the radio with # on a D-STAR
// channel; the rows and one empty to add
function dstarContactsCard() {
    const list = app.codeplug.dstarContacts;
    const body = el('tbody');
    const fill = () => {
        const rows = list.map((c, i) => el('tr', {},
            el('td', {}, narrow(asciiInput(c.name, 16, (v) => (c.name = v.replace(/ +$/, '')), false), 10)),
            el('td', {}, narrow(asciiInput(c.your, 8, (v) => {
                c.your = v.replace(/ +$/, '');
                if (!c.your.trim()) {
                    list.splice(i, 1); // no YOUR: gone (it would end the list on the radio)
                    fill();
                }
            }), 7)),
            el('td', {}, iconButton('trash', t('delete'), () => {
                list.splice(i, 1);
                fill();
                checkUnsaved();
            }))));
        if (list.length < DL.CONTACTS_MAX) {
            const add = {name: '', your: ''};
            rows.push(el('tr', {},
                el('td', {}, narrow(asciiInput('', 16, (v) => (add.name = v.replace(/ +$/, '')), false), 10)),
                el('td', {}, narrow(asciiInput('', 8, (v) => {
                    add.your = v.replace(/ +$/, '');
                    if (add.your.trim()) {
                        list.push(add);
                        fill();
                    }
                }), 7)),
                el('td', {})));
        }
        body.replaceChildren(...rows);
    };
    fill();
    return el('div', {class: 'card form-card'},
        el('h3', {class: 'card-title'}, t('dstarContacts')),
        el('p', {class: 'muted'}, t('helpDstarContacts')),
        el('div', {class: 'table-wrap'}, el('table', {class: 'grid'},
            el('thead', {}, el('tr', {}, [t('name'), 'YOUR', ''].map((k) => el('th', {}, k)))),
            body)));
}

// The user's tones (a custom data block, OpenDMR #364): each a list of Hz/ms notes; empty: the radio's built-in tone
// (talk permit: none, then only DMR's start beep option). Heard here with Play, a preset to start from
function userTonesCard() {
    const tones = app.codeplug.userTones;
    const labels = {boot: 'toneBoot', talkPermit: 'toneTalkPermit', lowBattery: 'toneLowBattery'};
    const row = (slot) => {
        const input = el('input', {value: UT.format(tones[slot]), spellcheck: false, placeholder: t('toneBuiltIn')});
        const set = (notes) => {
            tones[slot] = notes;
            input.value = UT.format(notes);
            input.classList.remove('invalid');
            checkUnsaved();
        };
        input.addEventListener('change', () => {
            const notes = UT.parse(input.value.trim());
            if (notes === null) {
                input.classList.add('invalid');
                toast(t('toneBad'));
                return;
            }
            set(notes);
        });
        return el('div', {class: 'field wide'},
            el('label', {}, t(labels[slot])),
            input,
            el('div', {class: 'id-sources', style: 'margin-top:4px'},
                button(t('tonePlay'), null, () => UT.play(tones[slot].length ? tones[slot] : UT.PRESETS[slot]), 'ghost'),
                button(t('tonePreset'), null, () => set(UT.PRESETS[slot].map((n) => [...n])), 'ghost'),
                button(t('toneClear'), null, () => set([]), 'ghost')));
    };
    return el('div', {class: 'card form-card'},
        el('h3', {class: 'card-title'}, t('tonesTitle')),
        el('p', {class: 'muted'}, t('tonesIntro')),
        el('div', {class: 'fields'}, ...UT.SLOTS.map(row)));
}

export function viewGeneral(main) {
    const g = app.codeplug.general;
    const info = app.radio ? [
        [t('model'), 'Baofeng DM-32'],
        [t('firmware'), firmwareRelease(app.radio.git) ? `${firmwareRelease(app.radio.git)} (${app.radio.git})` : app.radio.git],
        [t('buildTime'), buildTime(app.radio.build)],
        [t('flashId'), '0x' + app.radio.flashId.toString(16).toUpperCase()],
    ] : null;
    main.append(pageHead(t('general')),
        el('div', {class: 'general-cards'},
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('identity')),
                el('div', {class: 'fields'},
                    field(t('callsign'), nameInput(g.callsign, 8, (v) => (g.callsign = v.toUpperCase()))),
                    field(t('dmrId'), valueInput(g.dmrId, (v) => (g.dmrId = v), intRange(0, 16777215))),
                    field(t('nxdnId'), valueInput(g.nxdnId || '', (v) => (g.nxdnId = v || 0),
                        (s) => (s === '' ? 0 : intRange(1, 65535)(s)), (v) => v || ''), {help: 'helpNxdnId'}))),
            dstarCard(),
            dstarRepeatersCard(),
            dstarContactsCard(),
            bootImageCard(),
            userTonesCard(),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('radioInfo')),
                info ? el('dl', {class: 'info'}, info.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))
                    : el('p', {class: 'muted'}, t('notConnected'))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, 'OpenDMR CPS'),
                el('dl', {class: 'info'}, el('dt', {}, t('version')), el('dd', {}, 'v' + VERSION)))));
}

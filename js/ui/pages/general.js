// The general page

import * as BOOT from '../../codeplug/boot_image.js';
import {t} from '../../i18n.js';
import {VERSION} from '../../version.js';
import {button, check, el, field, intRange, nameInput, pageHead, pickFiles, select, toast, valueInput} from '../dom.js';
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
            bootImageCard(),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, t('radioInfo')),
                info ? el('dl', {class: 'info'}, info.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))
                    : el('p', {class: 'muted'}, t('notConnected'))),
            el('div', {class: 'card form-card'},
                el('h3', {class: 'card-title'}, 'OpenDMR CPS'),
                el('dl', {class: 'info'}, el('dt', {}, t('version')), el('dd', {}, 'v' + VERSION)))));
}

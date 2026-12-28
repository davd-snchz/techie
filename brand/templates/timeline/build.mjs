// The Timeline in motion, as one page to play with. Run: npm run timeline -- --lang es
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../lib/page.mjs';
import { byTimeLeft, core, exact, facts, isAhead, lineCalendar, sentence } from '../lib/words.mjs';
import { crowd } from '../ui/crowd.mjs';
import { kit } from '../ui/kit.mjs';

const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'en';
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
/** A module as a plain script: its functions stay, its imports and exports go. */
const inline = (file) => read(file).replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const k = kit({ lang }), night = kit({ mode: 'night', lang }), { t } = k;

const acts = `<div class="row fill acts">${k.main(t('Open website', 'Abrir web'), { glyph: 'open' })}${k.button(t('See details', 'Ver ficha'))}</div>`;
const data = [...core, ...crowd(50)].filter(isAhead).sort(byTimeLeft).map((o) => ({ ...facts(o), say: `${o[lang]}. ${sentence(o, lang)}, ${exact(o, lang)}`, html: k.about(o, '§', acts) }));
const last = Math.max(...data.map((o) => Math.max(o.n, o.event?.[1] ?? 0))) + 20;
const say = { selected: t('Selected', 'Seleccionada'), pointed: t('Under the pointer', 'Señalada'), first: t('The least time left', 'La que menos tiempo tiene'), ahead: t('further on', 'más adelante') };

const group = (cls, name, label, list) => `<div class="${cls === 'tab' ? 'tabs' : 'row'}" role="group" aria-label="${label}">${list.map(([value, words], i) => `<button type="button" class="${cls} ${i ? '' : 'on'}" data-${name}="${value}" aria-pressed="${!i}">${words}</button>`).join('')}</div>`;
const all = t('All', 'Todas');
const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>Timeline</title><meta name="viewport" content="width=device-width"><style>${css}${read('../ui/ui.css').replaceAll('var(--quick)', '.15s')}${read('line.css')}</style></head>
<body class="day"><header class="top"><span class="lockup">${k.logo(28)}</span><span class="lockup dark">${night.logo(28)}</span><nav><span class="nav on">Timeline</span><span class="nav">${t('Galaxy', 'Galaxia')}</span><span class="nav">Feed</span></nav><span class="wide">${k.main(t('Add', 'Añadir'), { glyph: 'add' })}</span></header>
<main><section id="panel"></section>
<div class="options"><div class="scroll">${group('chip', 'filter', t('Filter', 'Filtro'), [['all', all], ['pending', t('Pending', 'Pendientes')], ['applied', t('Applied', 'Solicitadas')]])}</div>
<div class="row">${group('tab', 'amount', t('Show', 'Mostrar'), [['0', all], ['30', t('Next 30', '30 próximas')], ['8', t('Next 8', '8 próximas')]])}<span class="wide">${group('tab', 'zoom', t('Scale', 'Escala'), [['30', t('Weeks', 'Semanas')], ['10', t('Months', 'Meses')]])}</span>${group('tab', 'mode', t('Colour', 'Color'), [['day', t('White', 'Blanco')], ['night', t('Black', 'Negro')]])}</div></div>
<div id="line" class="wide"><div id="scroll"><div id="world"><svg aria-hidden="true"></svg><div id="hits" role="group" aria-label="${t('Opportunities', 'Oportunidades')}"></div></div></div><div class="ends">${k.button(t('Back to today', 'Volver a hoy'), { glyph: 'back', attrs: 'id="today"' })}<button type="button" class="btn" id="more"></button></div></div>
<ul id="stem" class="stem"></ul><p id="none" hidden>${t('Nothing with this filter.', 'No hay ninguna con este filtro.')}</p></main>
<footer><span class="mouse">${t('Point at a spike to read about it, or press it to keep it selected. Take it by the tip to bend it.', 'Pasa el ratón por un pico para ver su información o púlsalo para dejarlo seleccionado. También puedes agarrarlo por la punta y doblarlo.')}</span><span class="touch">${t('Touch a spike to read about it.', 'Toca un pico para ver su información.')}</span> ${t('Applications go up and Events go down. The longer the spike, the less time is left. Red is the last week, hatched is not open yet, hollow is already applied. The Opportunities are invented.', 'Arriba están los plazos y abajo los eventos. Cuanto más largo es el pico, menos tiempo queda. En rojo, la última semana; rayado, lo que aún no ha abierto; hueco, lo ya solicitado. Las oportunidades son inventadas.')}</footer>
<script>{const DATA=${JSON.stringify(data)},CALENDAR=${JSON.stringify(lineCalendar(lang, last))},SAY=${JSON.stringify(say)};
${inline('../lib/shapes.mjs')}{${inline('../lib/spikes.mjs')}
${read('line.js')}}}</script></body></html>`;
const out = path.join(import.meta.dirname, '../out/timeline');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `index-${lang}.html`), html);
console.log(`out/timeline/index-${lang}.html`, data.length);

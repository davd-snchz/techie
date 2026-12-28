// PROTOTYPE, throwaway. Three variants of the Timeline on one page. Run: npm run timeline:prototype
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../../lib/page.mjs';
import { date, exact, facts, isAhead, lineCalendar, nextDay, sentence, situation } from '../../lib/words.mjs';
import { kit } from '../../ui/kit.mjs';
import { scenes } from './scenes.mjs';

const lang = 'es', k = kit({ lang });
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
const inline = (file) => read(file).replace(/^import .*\n/gm, '').replace(/^export /gm, '');

// Order of specs.md v0.7: applied with only a window, and Events under way since yesterday, go last.
const late = (o) => (o.status === 'applied' && !o.event) || (situation(o) === 'running' && o.event[0] < 0);
const order = (a, b) => late(a) - late(b) || nextDay(a) - nextDay(b);
const inDays = (n) => ['hoy', 'mañana'][n] ?? `en ${n} días`;
/** Every date still ahead of the person, the Next Date first. */
const dates = (o) => {
  const applied = o.status === 'applied', out = [], add = (type, day, verb) => day >= 0 && out.push({ type, day, words: `${verb} ${inDays(day)}`, on: date(day, lang) });
  if (o.window && !(applied && o.event)) { if (o.window[0] > 0) add('open', o.window[0], 'Abre'); add('close', o.window[1], 'Cierra'); if (o.window[0] <= 0 && o.window[1] > 1) out.at(-1).words = `Quedan ${o.window[1]} días`; }
  if (o.event) { if (o.event[0] >= 0) add('start', o.event[0], 'Empieza'); else if (!o.window || applied) add('end', o.event[1], 'En curso, termina'); }
  return out;
};
const acts = (o, open = true) => `<div class="row acts">${k.main('Abrir web', { glyph: 'open' })}${open ? k.button('Ver ficha', { attrs: `data-open="${o.id}"` }) : ''}</div>`;
const view = (o) => {
  const about = k.about(o, '§', acts(o)).replace(/<h2 class="h2">(.*?)<\/h2>/, `<h2 class="h2"><button type="button" class="title" data-open="${o.id}">$1</button></h2>`);
  const when = (label, [a, b]) => `<li><b>${label}</b><span class="mono">${a === b ? date(a, lang, { year: true }) : `${date(a, lang, { year: true })} a ${date(b, lang, { year: true })}`}</span></li>`;
  return {
    ...facts(o), name: o.es, say: `${o.es}. ${sentence(o, lang)}, ${exact(o, lang)}`, sentence: sentence(o, lang), exact: exact(o, lang), dates: dates(o), late: late(o), html: about,
    count: k.count(o, true), meta: `<div class="row" style="gap:4px 16px">${k.category(o)}${k.place(o)}</div>`, acts: acts(o),
    sheet: `<h2 class="h2">${o.es}</h2><p class="${situation(o) === 'closing' ? 'u' : ''}"><b>${sentence(o, lang)}</b></p>${k.shape(o, 320)}<ul class="facts">${o.window ? when('Plazo', o.window) : ''}${o.event ? when('Evento', o.event) : ''}</ul><div class="row" style="gap:4px 16px">${k.category(o)}${k.place(o)}</div><p class="m">Ficha provisional: su diseño no se decide en este prototipo.</p>`,
  };
};
const data = Object.fromEntries(Object.entries(scenes).map(([id, [label, list]]) => {
  const items = list.filter(isAhead).sort(order).map(view), last = Math.max(50, ...items.flatMap((o) => o.dates.map((d) => d.day))) + 20;
  return [id, { label, items, calendar: { ...lineCalendar(lang, last), named: Array.from({ length: last + 1 }, (_, d) => date(d, lang)) } }];
}));

const group = (name, label, list, on = 0) => `<div class="tabs" role="group" aria-label="${label}">${list.map(([value, words], i) => `<button type="button" class="tab ${i === on ? 'on' : ''}" data-${name}="${value}" aria-pressed="${i === on}">${words}</button>`).join('')}</div>`;
const chips = (name, list) => `<div class="row" role="group">${list.map(([value, words], i) => `<button type="button" class="chip ${i ? '' : 'on'}" data-${name}="${value}" aria-pressed="${!i}">${words}</button>`).join('')}</div>`;
const A = `<main><section id="panel"></section>
<div class="options"><div class="scroll">${chips('filter', [['all', 'Todas'], ['pending', 'Pendientes'], ['applied', 'Solicitadas']])}</div>
<div class="row">${group('amount', 'Mostrar', [['0', 'Todas'], ['30', '30 próximas'], ['8', '8 próximas']])}<span class="wide">${group('zoom', 'Escala', [['110', 'Días'], ['30', 'Semanas'], ['10', 'Meses']], 1)}</span></div></div>
<div id="line" class="wide"><div id="scroll"><div id="world"><svg aria-hidden="true"></svg><div id="hits" role="group" aria-label="Oportunidades"></div></div></div><div class="ends">${k.button('Volver a hoy', { glyph: 'back', attrs: 'id="today"' })}<button type="button" class="btn" id="more"></button></div></div>
<ul id="stem" class="stem"></ul><p id="none" hidden>No hay ninguna con este filtro.</p></main>`;
const B = `<main class="lanes"><div class="bar-b"><p class="m">Cada fila es una oportunidad. La hoja es su plazo entero y la estrella, su evento.</p>${group('zoom', 'Escala', [['22', 'Semanas'], ['8', 'Meses']])}</div><div id="lanes" tabindex="0"></div></main>`;
const C = `<main class="tree"><ol id="tree"></ol></main>`;

const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PROTOTYPE · Timeline</title><meta name="viewport" content="width=device-width"><style>${css}${read('../../ui/ui.css').replaceAll('var(--quick)', '.15s')}${read('../line.css')}${read('prototype.css')}</style></head>
<body class="day"><header class="top"><span class="lockup">${k.logo(28)}</span><nav><span class="nav on">Timeline</span><span class="nav">Galaxia</span><span class="nav">Feed</span></nav><span class="wide">${k.main('Añadir', { glyph: 'add' })}</span></header>
<div id="root"></div><dialog id="sheet"><div class="stack"></div><form method="dialog">${k.button('Cerrar').replace('type="button"', 'type="submit"')}</form></dialog>
<div id="switcher" role="group" aria-label="Prototipo"><button type="button" data-step="-1" aria-label="Variante anterior">←</button><b></b><button type="button" data-step="1" aria-label="Variante siguiente">→</button><select aria-label="Datos"></select></div>
<script>{const SCENES=${JSON.stringify(data)},VIEWS=${JSON.stringify({ D: ['Elegida (A + C)'], A: ['Picos', A], B: ['Carriles', B], C: ['Ramas', C] })};
const SAY={selected:'Seleccionada',pointed:'Señalada',first:'La que menos tiempo tiene',ahead:'más adelante'};
${read('shell.js')}
${inline('../../lib/shapes.mjs')}
if(variant==='A'){${inline('../../lib/spikes.mjs')}
${read('../line.js')}}
if(variant==='B'){${read('b.js')}}
if(variant==='C'){${read('c.js')}}
}</script></body></html>`;
const out = path.join(import.meta.dirname, '../../out/timeline');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'prototype.html'), html);
console.log(path.join(out, 'prototype.html'));

// PROTOTYPE, throwaway. Three variants of the Galaxy on one page. Run: npm run galaxy:prototype
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../../lib/page.mjs';
import { surface, tokens } from '../../lib/tokens.mjs';
import { sample } from '../../lib/words.mjs';
import { kit } from '../../ui/kit.mjs';
import { scenes } from './scenes.mjs';

const k = kit({ mode: 'night', lang: 'es' });
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
const words = read('../../lib/words.mjs').replace(/^import .*\n/gm, '').replace(/^export const sample = .*$/m, `const sample = { today: '${sample.today}', opportunities: [] };`).replace(/^export /gm, '');
const data = Object.fromEntries(Object.entries(scenes).map(([id, [label, list]]) => [id, { label, list: list.map((o) => ({ ...o, meta: `<div class="row" style="gap:4px 16px">${k.category(o)}${k.place(o)}</div>` })) }]));
const group = (name, label, list) => `<div class="field"><span class="label">${label}</span><div class="tabs" role="group" aria-label="${label}">${list.map(([v, w], i) => `<button type="button" class="tab ${i ? '' : 'on'}" data-${name}="${v}" aria-pressed="${!i}">${w}</button>`).join('')}</div></div>`;
const toggle = (id, label) => `<div class="row far" style="flex-wrap:nowrap"><span class="label">${label}</span>${k.toggle(label, true).replace('<button', `<button id="${id}"`)}</div>`;

const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PROTOTYPE · Galaxia accesible</title><meta name="viewport" content="width=device-width"><style>${css}${read('../../ui/ui.css').replaceAll('var(--quick)', '.15s')}${read('prototype.css')}</style></head>
<body class="night"><header class="top"><span class="lockup">${k.logo(28)}</span><nav><span class="nav">Timeline</span><span class="nav on">Galaxia</span><span class="nav">Feed</span></nav><span class="wide">${k.main('Añadir', { glyph: 'add' })}</span></header>
<div class="before"><h1 class="h1">Lo que viene, y cuánto te queda</h1><p>Texto de relleno: la landing real tiene aquí la frase de la marca, los botones y la Timeline de ejemplo.</p></div>
<a id="skip" href="#after">Saltar la Galaxia</a>
<div id="stage" role="group" aria-label="Galaxia"><canvas aria-hidden="true"></canvas><div id="snippet" aria-hidden="true"></div><ul id="keys" aria-label="Oportunidades, primero la que tiene menos tiempo"></ul><section id="panel" aria-label="Seleccionada" hidden></section><p id="more"></p><p id="news" aria-hidden="true"></p><p id="say" role="status"></p>
<div id="spans" class="tabs" role="group" aria-label="Cuánto tiempo cabe"><button type="button" class="tab" data-span="9">Semana</button><button type="button" class="tab" data-span="38">Mes</button><button type="button" class="tab" data-span="400">Año</button></div>
<div id="preview" role="group" aria-label="Vista previa"><button type="button" data-go="-1" aria-label="Anterior">‹</button><button type="button" id="pause">Pausar</button><button type="button" data-go="1" aria-label="Siguiente">›</button></div>
<div id="tools">${k.only('pause', 'Parar el giro', { attrs: 'id="stop" title="Parar el giro"' })}${k.only('add', 'Acercar', { attrs: 'data-zoom="1.35"' })}${k.only('less', 'Alejar', { attrs: 'data-zoom="0.74"' })}${k.only('recentre', 'Volver al centro', { attrs: 'id="centre"' })}${k.only('options', 'Opciones de la galaxia', { attrs: 'id="options"' })}</div></div>
<div id="after" class="after" tabindex="-1"><h2 class="h2">Tu IA</h2><p>Texto de relleno: el resto de la landing.</p></div>
<dialog id="sheet"><div class="stack"></div><form method="dialog">${k.button('Cerrar').replace('type="button"', 'type="submit"')}</form></dialog>
<dialog id="choices"><div class="stack"><h2 class="h2">Opciones de la galaxia</h2>${group('amount', 'Mostrar', [['0', 'Todas'], ['30', '30 próximas'], ['8', '8 próximas']])}${group('minutes', 'Minutos por vuelta', [['2', '2'], ['4', '4'], ['10', '10']])}${toggle('lines', 'Líneas')}${toggle('auto', 'Vista previa')}</div><form method="dialog">${k.button('Cerrar').replace('type="button"', 'type="submit"')}</form></dialog>
<div id="switcher" role="group" aria-label="Prototipo"><button type="button" id="page"></button><button type="button" id="calm"></button><select aria-label="Datos"></select><button type="button" id="day">+1 día</button><button type="button" id="thread" hidden></button><code id="state"></code></div>
<script>{const ICONS=${JSON.stringify([k.icon('pause'), k.icon('next')])};const SCENES=${JSON.stringify(data)},COLOURS=${JSON.stringify(surface('night'))},SWALLOW=${parseFloat(tokens['motion.swallow'])};
const isUrgent=(d)=>d<=${tokens['time.week.max-days']};
${words}
${read('variants.js')}
${read('galaxy.js')}}</script></body></html>`;
const out = path.join(import.meta.dirname, '../../out/galaxy');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'prototype.html'), html);
console.log(path.join(out, 'prototype.html'));

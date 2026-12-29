// PROTOTYPE, throwaway. Three variants of the Feed on one page. Run: npm run feed:prototype
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../../lib/page.mjs';
import { categories, date, eventDates, nextDay, situation } from '../../lib/words.mjs';
import { iconNames } from '../../ui/icons.mjs';
import { kit } from '../../ui/kit.mjs';
import { own, scenes } from './scenes.mjs';

const lang = 'es', k = kit({ lang });
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
const short = (n) => date(n, lang, { weekday: false });
const data = (o) => ({
  id: o.id, title: o.es, desc: o.desc, link: o.link, votes: o.votes, ago: o.ago, by: o.by, mine: !!o.mine, copied: !!o.copied, settled: !!o.settled, voted: !!o.voted, category: o.category, mode: o.mode, place: o.place?.es ?? '',
  passed: situation(o) === 'passed', left: nextDay(o), posted: short(-o.ago), edited: o.edited === undefined ? '' : short(-o.edited),
  when: k.when(o), shape: k.shape(o, 200), long: k.shape(o, 320), count: k.count(o), xl: k.count(o, true), facts: k.category(o) + k.place(o),
  dates: [o.window && ['Plazo', `${short(o.window[0])} – ${short(o.window[1])}`], o.event && ['Evento', eventDates(o.event, lang)]].filter(Boolean),
});
const json = (v) => JSON.stringify(v).replaceAll('<', '\\u003c');
const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PROTOTYPE · Feed</title><meta name="viewport" content="width=device-width"><style>${css}${read('../../ui/ui.css').replaceAll('var(--quick)', '.12s')}${read('prototype.css')}</style></head>
<body class="day"><div class="screen day"></div><dialog class="day" id="sheet"></dialog><div id="toast" role="status"></div>
<div id="switcher" role="group" aria-label="Prototipo"><button type="button" data-step="-1" aria-label="Variante anterior">←</button><b></b><button type="button" data-step="1" aria-label="Variante siguiente">→</button>
<select id="data" aria-label="Datos">${Object.entries(scenes).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join('')}</select>
<select id="session" aria-label="Sesión"><option value="in">Con cuenta</option><option value="out">Sin cuenta</option><option value="blocked">Bloqueada</option></select>
<button type="button" id="phone">Ver en móvil</button><button type="button" id="red">Rojo: sí</button>
<select id="jump" aria-label="Ir a"><option value="">Ir a…</option><option value="my">Mis publicaciones</option><option value="passed">Una publicación pasada</option><option value="gone">Una publicación eliminada</option><option value="long">Un título muy largo</option></select></div>
<script>{const SCENES=${json(Object.fromEntries(Object.entries(scenes).map(([id, [, list]]) => [id, list.map(data)])))},OWN=${json(own.map(data))},
ICONS=${json(Object.fromEntries(iconNames.map((n) => [n, k.icon(n)])))},CATEGORIES=${json(Object.entries(categories).map(([id, n]) => [id, n.es]))},LOGO=${json(k.logo(28))},TODAY=${json(short(0))};
${read('feed.js')}}</script></body></html>`;
const out = path.join(import.meta.dirname, '../../out/feed');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'prototype.html'), html);
console.log(path.join(out, 'prototype.html'));

// The Galaxy in motion, as one page to play with. Run: npm run galaxy -- --lang es
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../lib/page.mjs';
import { surface, tokens } from '../lib/tokens.mjs';
import { byTimeLeft, core, eventDates, exact, isAhead, nextDay, sentence, situation } from '../lib/words.mjs';
import { crowd } from '../ui/crowd.mjs';

const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'en';
const t = (en, es) => (lang === 'es' ? es : en);
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');

const words = (o, i) => {
  const kind = situation(o), n = nextDay(o), dates = [];
  if (kind === 'unopened') dates.push(['open', o.window[0]]);
  if (o.window && kind !== 'applied' && kind !== 'running') dates.push(['close', o.window[1]]);
  if (o.event) dates.push(['event', Math.max(o.event[0], 0)]);
  if (!dates.length) dates.push(['close', o.window[1]]);
  const today = kind === 'closing' && n === 0; // its sentence already says the time
  return { i, name: o[lang], n, urgent: kind === 'closing', next: dates[0][0], dates, line: sentence(o, lang), date: today ? '' : exact(o, lang), more: o.event && o.window && kind !== 'applied' ? `${t('Event', 'Evento')}: ${eventDates(o.event, lang)}` : '' };
};
const data = [...core, ...crowd(50)].filter(isAhead).sort(byTimeLeft).map(words);
const group = (name, list) => `<span role="group">${list.map(([value, label], i) => `<button type="button" data-${name}="${value}" aria-pressed="${!i}"><i>${label}</i></button>`).join('')}</span>`;

const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>${t('Galaxy', 'Galaxia')}</title><meta name="viewport" content="width=device-width"><style>${css}${read('sky.css')}</style></head><body class="day">
<header><h1 class="display">${t('Galaxy', 'Galaxia')}</h1><p><span class="mouse">${t('Pull a Star: a thread ties it to its place and brings it back. It pushes the others aside, and hits them if it goes fast. Drag the background to turn the Galaxy.', 'Tira de una estrella: un hilo la une a su sitio y la devuelve. Aparta a las otras y, si va rápido, las golpea. Arrastra el fondo para girar la galaxia.')}</span><span class="touch">${t('Slide a finger to turn the Galaxy and touch a Star to select it.', 'Desliza el dedo para girar la galaxia y toca una estrella para seleccionarla.')}</span></p></header>
<div class="tools">${group('mode', [['night', t('Black', 'Negro')], ['day', t('White', 'Blanco')]])}${group('n', [['all', t('All', 'Todas')], [30, t('Next 30', '30 próximas')], [8, t('Next 8', '8 próximas')]])}<div>${group('min', [[2, '2'], [4, '4'], [10, '10']])}${t('minutes per turn', 'minutos por vuelta')}</div><span><button type="button" id="lines"><i>${t('Lines', 'Líneas')}</i></button></span><span><button type="button" id="pause"><i>${t('Pause the preview', 'Pausar vista previa')}</i></button></span></div>
<div class="stage night"><canvas aria-hidden="true"></canvas><div class="info"></div></div><div id="keys" role="group" aria-label="${t('Opportunities', 'Oportunidades')}"></div>
<script>{const DATA=${JSON.stringify(data)},COLOURS=${JSON.stringify({ day: surface('day'), night: surface('night') })},TURN=${parseFloat(tokens['motion.galaxy-turn']) / 60000};
${read('sky.js')}}</script></body></html>`;
const out = path.join(import.meta.dirname, '../out/galaxy');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `index-${lang}.html`), html);
console.log(`out/galaxy/index-${lang}.html`, data.length);

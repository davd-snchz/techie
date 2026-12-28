#!/usr/bin/env node
// Writes the interface to out/: a page with every element and view, and one image of each.
//   npm run ui                       the page and every image, in English
//   npm run ui -- --lang es          in Spanish
//   npm run ui -- timeline feed      the page and only these images
//   npm run ui -- --page             only the page
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { css as base } from '../lib/page.mjs';
import { tokens } from '../lib/tokens.mjs';
import { elements } from './elements.mjs';
import { kit } from './kit.mjs';
import { views } from './views.mjs';

const { values, positionals } = parseArgs({ options: { lang: { type: 'string', default: 'en' }, page: { type: 'boolean' }, scale: { type: 'string', default: '1' } }, allowPositionals: true });
const { lang } = values;
const WIDTHS = { wide: 1280, phone: 390 }, LEAST = [720, 780];
const day = kit({ lang }), night = kit({ mode: 'night', lang }), { t } = day;
const out = path.join(import.meta.dirname, '../out/ui');
fs.mkdirSync(out, { recursive: true });

const css = `${base}\n:root{--quick:${tokens['motion.quick']}}\n${fs.readFileSync(path.join(import.meta.dirname, 'ui.css'), 'utf8')}\n${fs.readFileSync(path.join(import.meta.dirname, 'sheet.css'), 'utf8')}`;
const inDay = views(day), inNight = views(night);
const screen = (view, mode, size) => {
  const drawn = (mode === 'day' ? inDay : inNight).find((v) => v.id === view.id);
  const least = (view.size ?? LEAST)[size === 'wide' ? 0 : 1];
  return `<div class="screen ${mode}" style="width:${WIDTHS[size]}px;min-height:${least}px">${drawn.render()}</div>`;
};
const first = (view) => (view.night ? 'night' : 'day');
const frame = (v, size) => `<div class="frame" data-width="${WIDTHS[size]}">${screen(v, first(v), size)}<template>${screen(v, first(v) === 'day' ? 'night' : 'day', size)}</template></div>`;
const sheet = (e, mode) => `<div class="sheet ${mode}">${e.html}</div>`;

const groups = [t('Main views', 'Vistas principales'), t('Second views', 'Vistas secundarias'), t('Account, moderation and other pages', 'Cuenta, moderación y otras páginas'), t('Empty, loading and failed', 'Vacías, cargando y con fallo')];
const parts = elements(day), partsAtNight = elements(night);
const title = t('Techie interface', 'Interfaz de Techie');
const page = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title><meta name="claude:search" content="${t('Design sheet of an app that shows opportunities on a timeline: every button, field, icon and view, by day and at night, on a computer and on a phone.', 'Hoja de diseño de una app que muestra oportunidades en una línea de tiempo: cada botón, campo, icono y vista, de día y de noche, en ordenador y en móvil.')}"><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body class="day guide"><header class="intro">${day.logo(36)}<h1 class="h1">${t('Every view, button and element', 'Cada vista, botón y elemento')}</h1><p class="m">${t('The Opportunities are invented, and today is Mon 28 Dec.', 'Las oportunidades son inventadas y hoy es lun 28 dic.')}</p>
<nav>${[...parts.map((e) => [e.id, e.name]), ...groups.map((g, i) => [`views-${i + 1}`, g])].map(([id, name]) => `<a href="#${id}">${name}</a>`).join('')}</nav></header>
${parts.map((e, i) => `<section id="${e.id}"><h2 class="h2">${e.name}</h2>${e.note ? `<p class="m">${e.note}</p>` : ''}<div class="twin">${sheet(e, 'day')}${sheet(partsAtNight[i], 'night')}</div></section>`).join('')}
${groups.map((g, i) => `<section id="views-${i + 1}"><h2 class="h2">${g}</h2>${inDay.filter((v) => v.group === i + 1).map((v) => `<article id="view-${v.id}"><div class="row far"><h3 class="h3">${v.name}</h3>${day.tabs([t('Day', 'Día'), t('Night', 'Noche')], v.night ? 1 : 0)}</div><div class="frames">${frame(v, 'wide')}${frame(v, 'phone')}</div></article>`).join('')}</section>`).join('')}
<script>{
  // Every frame is a real screen, shrunk to the room it has.
  const fit = new ResizeObserver((all) => all.forEach(({ target, contentRect }) => (target.firstElementChild.style.zoom = contentRect.width / target.dataset.width)));
  document.querySelectorAll('.frame').forEach((frame) => fit.observe(frame));
  document.querySelectorAll('article > .row .tabs').forEach((tabs) => tabs.addEventListener('click', ({ target }) => {
    const chosen = [...tabs.children].indexOf(target.closest('.tab'));
    if (chosen < 0) return;
    [...tabs.children].forEach((tab, i) => { tab.classList.toggle('on', i === chosen); tab.setAttribute('aria-pressed', i === chosen); });
    tabs.closest('article').querySelectorAll('.frame').forEach((frame) => {
      const [shown, other] = [frame.firstElementChild, frame.querySelector('template')];
      if (shown.classList.contains(chosen ? 'night' : 'day')) return;
      const next = other.content.firstElementChild;
      next.style.zoom = shown.style.zoom;
      shown.replaceWith(next);
      other.content.append(shown);
    });
  }));
  document.addEventListener('click', (event) => { const link = event.target.closest('.screen a, .sheet a'); if (link) event.preventDefault(); });
}</script></body></html>`;
fs.writeFileSync(path.join(out, `index-${lang}.html`), page);
console.log(`✓ index-${lang}.html`);

if (!values.page) {
  const shots = [
    ...parts.flatMap((e, i) => [[e.id, `${e.id}-day`, sheet(e, 'day'), 960], [e.id, `${e.id}-night`, sheet(partsAtNight[i], 'night'), 960]]),
    ...inDay.flatMap((v) => Object.keys(WIDTHS).map((size) => [v.id, `view-${v.id}-${size}`, screen(v, first(v), size), WIDTHS[size]])),
  ].filter(([id]) => !positionals.length || positionals.includes(id));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const tab = await browser.newPage({ deviceScaleFactor: Number(values.scale) });
  await tab.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><div id="stage"></div>`);
  for (const [, name, html, width] of shots) {
    await tab.setViewportSize({ width, height: 900 });
    await tab.evaluate((h) => { document.getElementById('stage').innerHTML = h; return document.fonts.ready; }, html);
    const spill = await tab.evaluate((w) => [...document.querySelectorAll('.body *')].filter((e) => !e.closest('svg,.scroll,.bleed,.sky') && getComputedStyle(e).display !== 'inline' && e.getBoundingClientRect().right > w + 1).length, width);
    await tab.locator('#stage > *').screenshot({ path: path.join(out, `${name}-${lang}.png`) });
    console.log(`${spill ? '✗ wider than the screen:' : '✓'} ${name}-${lang}.png`);
    if (spill) process.exitCode = 1;
  }
  await browser.close();
}

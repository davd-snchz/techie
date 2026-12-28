// Every piece: its size and how it is drawn. Words come from copy.json.
import fs from 'node:fs';
import path from 'node:path';
import { BRAND, STEPS, stepColor, stepFor, tokens } from './lib/tokens.mjs';
import { day, markSvg, night } from './lib/mark.mjs';
import { galaxy, star, timeline } from './lib/art.mjs';

const sample = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'sample.json'), 'utf8'));
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const lines = (s) => esc(s).replaceAll('\n', '<br>');
const at = (style, html) => `<div style="position:absolute;${style}">${html}</div>`;
const lockup = (mode, height) =>
  fs.readFileSync(path.join(BRAND, `assets/lockup-${mode}.svg`), 'utf8').replace(/width="\d+" height="64"/, `height="${height}"`);
const rows = (lang) => sample.timeline.dates.map((dates, i) => ({ name: sample.timeline[lang][i], dates }));
const title = (text, size) => `<h1 class="display" style="font-size:${size}px">${lines(text)}</h1>`;
const piece = (mode, w, h, html) => `<div class="piece ${mode}" style="width:${w}px;height:${h}px">${html}</div>`;

const swatch = (step, note) => `
  <div style="background:${stepColor(step)};color:var(--role-on-time);border-radius:var(--radius-card);padding:20px;flex:1">
    <b style="font-size:22px">${note}</b><p class="mono" style="margin-top:44px">time.${step}<br>${stepColor(step)}</p>
  </div>`;
const form = (mode, kind, days, name) => `
  <div style="display:flex;align-items:center;gap:14px"><svg width="44" height="44">${star(kind, { x: 22, y: 22, r: 17, days, mode })}</svg><span>${name}</span></div>`;

export const pieces = {
  avatar: {
    width: 1024, height: 1024,
    render: (d) => piece(d.name, 1024, 1024, at('left:192px;top:192px', markSvg(d.name === 'day' ? day : night, 640))),
  },
  og: {
    width: 1200, height: 630,
    render: (d) => piece('night', 1200, 630,
      at('right:-150px;top:-85px', galaxy(800, sample.galaxy)) + at('left:64px;top:60px', lockup('night', 56)) +
      at('left:64px;bottom:60px;width:520px', `${title(d.title, 74)}<p class="muted" style="font-size:24px;margin-top:24px;max-width:430px">${esc(d.desc)}</p>`)),
  },
  'social-preview': {
    width: 1280, height: 640,
    render: (d) => piece('day', 1280, 640,
      at('left:64px;top:60px', lockup('day', 56)) + at('left:64px;bottom:60px', title(d.title, 74)) +
      at('right:64px;top:130px', timeline(400, rows(d.lang), { zoom: 1.45 }))),
  },
  post: {
    width: 1080, height: 1350,
    render: (d) => `<div class="piece" style="width:1080px;height:1350px;background:${stepColor(stepFor(d.days))};color:var(--role-on-time)">
      ${at('left:80px;top:80px', lockup('mono', 64))}
      ${at('left:64px;top:300px', `<div class="display" style="font-size:560px;line-height:.8">${esc(d.count)}</div><div class="display" style="font-size:120px;margin:56px 0 0 12px">${esc(d.unit)}</div>`)}
      ${at('left:80px;right:80px;bottom:80px;border-top:3px solid;padding-top:32px', `<b style="font-size:44px">${esc(d.title)}</b><p style="font-size:34px;margin-top:6px">${esc(d.desc)}</p>`)}</div>`,
  },
  story: {
    width: 1080, height: 1920,
    render: (d) => piece('night', 1080, 1920,
      at('left:80px;top:290px', title(d.title, 104)) + at('left:-60px;top:560px', galaxy(1200, sample.galaxy)) +
      at('left:80px;bottom:270px', lockup('night', 64))),
  },
  board: {
    width: 1600, height: 1830,
    render: () => `<div class="piece day" style="width:1600px;height:1830px">
      <div class="piece night" style="width:1600px;height:700px">
        ${at('right:-40px;top:-80px', galaxy(860, sample.galaxy))}${at('left:80px;top:72px', lockup('night', 72))}
        ${at('left:80px;bottom:72px', title('What’s next,\nand how long\nyou have.', 104))}</div>
      <div style="padding:56px 80px;display:grid;gap:52px">
        <section><h2>Colour is the time left</h2><div style="display:flex;gap:12px;margin-top:20px">
          ${[['far', 'More than 90 days'], ['season', 'Up to 90 days'], ['month', 'Up to 30 days'], ['week', 'Up to 7 days'], ['now', 'Today or tomorrow']].map((s) => swatch(...s)).join('')}</div></section>
        <section><h2>Shape is what it is</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:20px">
          ${['day', 'night'].map((m) => `<div class="${m}" style="border:1px solid var(--role-${m}-border);border-radius:var(--radius-card);padding:26px 30px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;font-size:18px">
            ${form(m, 'window', 6, 'Window closes')}${form(m, 'event', 24, 'Event starts')}${form(m, 'unopened', undefined, 'Not open yet')}${form(m, 'applied', undefined, 'Applied')}${form(m, 'discarded', undefined, 'Discarded')}${form(m, 'passed', undefined, 'Passed')}</div>`).join('')}</div></section>
        <section style="display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center">
          <div>${timeline(700, rows('en'), { rowHeight: 74 })}</div>
          <div><p class="muted" style="font-size:20px">Summer internship</p>
            <div style="display:flex;align-items:baseline;gap:16px"><span class="display" style="font-size:180px">6</span><span class="display" style="font-size:64px">days left</span></div>
            <p class="mono muted" style="margin:16px 0 24px;font-size:16px">Closes Sat 6 Mar 2027, 23:59</p>
            <span style="display:inline-block;background:var(--role-day-action);color:var(--role-day-on-action);border-radius:var(--radius-round);padding:14px 26px;font-weight:500">Open website</span></div></section>
        <section style="display:flex;align-items:center;gap:56px">
          ${markSvg(day, 120)}${markSvg({ ...day, small: true }, 32)}${markSvg({ ...day, small: true }, 16)}<span>${markSvg({ disk: 'currentColor', mono: true }, 72)}</span>${lockup('day', 72)}
          <div style="margin-left:auto;display:flex;height:72px;width:300px;border-radius:var(--radius-round);overflow:hidden">${STEPS.map((s, i) => `<i style="flex:${1.4 ** (4 - i)};background:${stepColor(s)}"></i>`).join('')}</div></section>
      </div></div>`,
  },
};

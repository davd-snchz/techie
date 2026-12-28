// Every piece: its size and how it is drawn. Words come from copy.json.
import fs from 'node:fs';
import path from 'node:path';
import { BRAND, isUrgent, surface } from './lib/tokens.mjs';
import { day, markSvg, night } from './lib/mark.mjs';
import { core } from './lib/words.mjs';
import { galaxy, timeline } from './lib/art.mjs';
import { rays, star } from './lib/shapes.mjs';

const lines = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('\n', '<br>');
const at = (style, html) => `<div style="position:absolute;${style}">${html}</div>`;
const lockup = (mode, height) =>
  fs.readFileSync(path.join(BRAND, `assets/lockup-${mode}.svg`), 'utf8').replace(/width="\d+" height="64"/, `height="${height}"`);
const title = (text, size) => `<h1 class="display" style="font-size:${size}px">${lines(text)}</h1>`;
const piece = (mode, w, h, html) => `<div class="piece ${mode}" style="width:${w}px;height:${h}px">${html}</div>`;
const svg = (w, h, content, box = `0 0 ${w} ${h}`) => `<svg width="${w}" height="${h}" viewBox="${box}">${content}</svg>`;
/** The Galaxy in a box of w × h, with (cx, cy) as its centre and `reach` as its radius. */
const sky = (w, h, cx, cy, reach, options) => svg(w, h, `<g transform="translate(${cx} ${cy}) scale(${reach / 560})">${galaxy(options).svg}</g>`);
const quiet = { scale: false, selected: 'hackathon' };
/** The Timeline scaled to a width. */
const line = (w, options) => {
  const { svg: drawing, width, height } = timeline({ names: true, ...options });
  return svg(w, Math.round((height * w) / width), drawing, `0 0 ${width} ${height}`);
};

export const pieces = {
  avatar: {
    width: 1024, height: 1024,
    render: (d) => piece(d.name, 1024, 1024, at('left:162px;top:162px', markSvg(d.name === 'day' ? day : night, 700))),
  },
  og: {
    width: 1200, height: 630,
    render: (d) => piece('night', 1200, 630, at('inset:0', sky(1200, 630, 890, 330, 400, quiet)) + at('left:64px;top:60px', lockup('night', 54)) + at('left:64px;bottom:60px', title(d.title, 58))),
  },
  'social-preview': {
    width: 1280, height: 640,
    render: (d) => piece('day', 1280, 640, at('left:0;bottom:24px', line(1280, { lang: d.lang, width: 1500, items: core.filter((o) => o.id !== 'conference') })) + at('right:64px;top:52px', lockup('day', 56)) + at('right:64px;top:128px;text-align:right', title(d.title, 34))),
  },
  post: {
    width: 1080, height: 1350,
    render: (d) => {
      const urgent = isUrgent(d.days), c = surface(urgent ? 'day' : 'night'), body = surface('day').text, light = surface('night').text;
      const art = rays(760, 420, 240, 1500, 72, `stroke="${urgent ? body : c.line}" stroke-width="${urgent ? 9 : 5}"`) + star(760, 420, 330, `fill="${urgent ? body : c.muted}"`, { waist: 0.13, minor: 0.45 });
      return `<div class="piece" style="width:1080px;height:1350px;background:${urgent ? c.urgent : c.bg};color:${light}">
        ${at('inset:0', svg(1080, 1350, art + `<path d="M0 1010L1080 960V1350H0Z" fill="${urgent ? body : c.panel}"/>`))}
        ${at('left:64px;top:190px', `<span class="display" style="font-size:620px;line-height:1">${d.days}</span>`)}
        ${at('left:80px;top:1052px', `<div class="display" style="font-size:52px">${lines(d.title)}</div><p style="font-size:32px;margin-top:8px">${lines(d.desc)}</p>`)}
        ${at('left:80px;bottom:56px;color:' + light, lockup('mono', 50))}
        ${at('left:78px;top:800px', `<span class="display" style="font-size:112px">${lines(d.unit)}</span>`)}</div>`;
    },
  },
  story: {
    width: 1080, height: 1920,
    render: (d) => piece('night', 1080, 1920, at('inset:0', sky(1080, 1920, 540, 1010, 560, quiet)) + at('left:80px;top:270px', title(d.title, 88)) + at('left:80px;bottom:270px', lockup('night', 64))),
  },
  timeline: {
    width: 1600, height: 760,
    render: ({ name, mode = 'day' }) => piece(mode, 1600, 760, at('left:0;top:20px', line(1600, { mode, lang: name.slice(-2) }))),
  },
  galaxy: {
    width: 1600, height: 1240,
    render: ({ name, mode = 'night' }) => piece(mode, 1600, 1240, sky(1600, 1240, 800, 615, 560, { mode, lang: name.slice(-2), selected: 'hackathon' })),
  },
};

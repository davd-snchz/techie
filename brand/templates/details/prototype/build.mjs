// PROTOTYPE, throwaway. Three variants of the form and the details on one page. Run: npm run details:prototype
import fs from 'node:fs';
import path from 'node:path';
import { css } from '../../lib/page.mjs';
import { sample } from '../../lib/words.mjs';
import { kit } from '../../ui/kit.mjs';
import { views } from '../../ui/views.mjs';

const k = kit({ lang: 'es' }), all = views(k), drawn = (id) => all.find((v) => v.id === id).render().replace(k.tabs(['Blanco', 'Negro'], 0), '');
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
/** A module of the templates, as a plain object in the page. */
const inline = (file, names, extra = '') => `const {${names}}=(()=>{${extra}${read(file).replace(/^import .*\n/gm, '').replace(/^export const sample = .*\n/m, `const sample={today:'${sample.today}',opportunities:[]};\n`).replace(/^export /gm, '')}\nreturn {${names}}})();\n`;
const page = drawn('detail'), cut = page.indexOf('<main'), end = page.indexOf('</main>') + 7;

const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PROTOTYPE · Ficha y formulario</title><meta name="viewport" content="width=device-width"><style>${css}${read('../../ui/ui.css').replaceAll('var(--quick)', '.12s')}${read('prototype.css')}</style></head>
<body class="day"><div id="root"></div><div id="toast" role="status"></div><div id="ask"></div><div id="switcher"></div>
<script>${inline('../../lib/shapes.mjs', 'star,burst,check,hatch')}${inline('../../ui/icons.mjs', 'icon')}${inline('../../lib/words.mjs', 'situation,sentence,nextDay,date,categories,eventDates,monthName', 'const isUrgent=(n)=>n<=7;')}
const TODAY='${sample.today}',FRAME=${JSON.stringify([page.slice(0, cut), page.slice(end)])},BEHIND=${JSON.stringify({ timeline: drawn('timeline'), feed: drawn('feed') })};
${['scenes.js', 'model.js', 'parts.js', 'a.js', 'b.js', 'c.js', 'shell.js'].map(read).join('\n')}</script></body></html>`;
const out = path.join(import.meta.dirname, '../../out/details');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'prototype.html'), html);
console.log(path.join(out, 'prototype.html'));

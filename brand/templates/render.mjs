#!/usr/bin/env node
// Renders the pieces to out/ at their exact pixel size.
//   npm run render                    everything
//   npm run render -- og post         only these pieces
//   npm run render -- --scale 2 og    double-size copies
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { cssVariables } from './lib/tokens.mjs';
import { pieces } from './pieces.mjs';

const { values, positionals } = parseArgs({ options: { scale: { type: 'string', default: '1' } }, allowPositionals: true });
const scale = Number(values.scale);
const unknown = positionals.filter((id) => !pieces[id]);
if (unknown.length) throw new Error(`Unknown pieces: ${unknown.join(', ')}. There are: ${Object.keys(pieces).join(', ')}`);

const require = createRequire(import.meta.url);
const face = (family, file, extra = '') =>
  `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${fs.readFileSync(require.resolve(file)).toString('base64')}) format("woff2");font-weight:100 900;${extra}}`;
const css = `
${face('Archivo', '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'font-stretch:62% 125%')}
${face('Geist', '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')}
${face('Geist Mono', '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2')}
:root{${cssVariables}}
*{box-sizing:border-box;margin:0}
body{font:var(--font-weight-regular) 16px/var(--font-leading-body) var(--font-family-text)}
svg{display:block}
.piece{position:relative;overflow:hidden}
.day{background:var(--role-day-bg);color:var(--role-day-text)}
.night{background:var(--role-night-bg);color:var(--role-night-text)}
.day .muted{color:var(--role-day-text-muted)}
.night .muted{color:var(--role-night-text-muted)}
.mono{font-family:var(--font-family-mono)}
.display,.black{font-family:var(--font-family-display);font-weight:var(--font-weight-black);font-stretch:calc(var(--font-stretch-black) * 1%)}
.display{letter-spacing:var(--font-tracking-display);line-height:var(--font-leading-display)}
.black{letter-spacing:-.05em}
.name{font:var(--font-weight-bold) 22px var(--font-family-display);font-stretch:calc(var(--font-stretch-bold) * 1%)}
.meta{font:var(--font-weight-regular) 14px var(--font-family-mono)}`;

const copy = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'copy.json'), 'utf8'));
const out = path.join(import.meta.dirname, 'out');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ deviceScaleFactor: scale });
for (const [id, piece] of Object.entries(pieces)) {
  if (positionals.length && !positionals.includes(id)) continue;
  for (const entry of copy[id] ?? [{}]) {
    await page.setViewportSize({ width: piece.width, height: piece.height });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${piece.render(entry)}`);
    await page.evaluate(() => document.fonts.ready);
    const name = [id, entry.name].filter(Boolean).join('-') + (scale === 1 ? '' : `@${scale}x`) + '.png';
    await page.screenshot({ path: path.join(out, name) });
    console.log(`✓ ${name}`);
  }
}
await browser.close();

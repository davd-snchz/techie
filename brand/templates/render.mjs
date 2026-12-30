#!/usr/bin/env node
// Renders the pieces to out/ at their exact pixel size.
//   npm run render                    everything
//   npm run render -- og post         only these pieces
//   npm run render -- --scale 2 og    double-size copies
//   npm run previews                  the previews of shared links, to brand/assets/ for the product
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { css } from './lib/page.mjs';
import { BRAND } from './lib/tokens.mjs';
import { pieces } from './pieces.mjs';

const { values, positionals } = parseArgs({ options: { scale: { type: 'string', default: '1' }, assets: { type: 'boolean', default: false } }, allowPositionals: true });
const scale = Number(values.scale);
const unknown = positionals.filter((id) => !pieces[id]);
if (unknown.length) throw new Error(`Unknown pieces: ${unknown.join(', ')}. There are: ${Object.keys(pieces).join(', ')}`);

const copy = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'copy.json'), 'utf8'));
const out = values.assets ? path.join(BRAND, 'assets') : path.join(import.meta.dirname, 'out');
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

#!/usr/bin/env node
// Writes the marks to brand/assets/. Run it after changing a colour in tokens.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as fontkit from 'fontkit';
import { BRAND, tokens } from './lib/tokens.mjs';
import { day, night, markShapes, markSvg } from './lib/mark.mjs';

const require = createRequire(import.meta.url);
const geist = fontkit
  .openSync(require.resolve('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'))
  .getVariation({ wght: tokens['font.weight.bold'] });

/** Mark and wordmark side by side, with the letters as outlines so no font is needed. */
function lockup(options) {
  const size = 50, scale = size / geist.unitsPerEm, tracking = parseFloat(tokens['font.tracking.display']) * geist.unitsPerEm;
  let x = 0;
  const run = geist.layout('techie');
  const letters = run.glyphs.map((glyph, i) => {
    const d = `<path transform="translate(${x.toFixed(1)} 0)" d="${glyph.path.toSVG()}"/>`;
    x += run.positions[i].xAdvance + tracking;
    return d;
  });
  const width = Math.ceil(78 + x * scale + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 64" width="${width}" height="64" role="img" aria-label="Techie">${markShapes(options)}<g transform="translate(78 47) scale(${scale} ${-scale})" fill="${options.disk}">${letters.join('')}</g></svg>`;
}

const files = {
  'mark-day.svg': markSvg(day),
  'mark-night.svg': markSvg(night),
  'mark-small-day.svg': markSvg({ ...day, small: true }, 16),
  'mark-small-night.svg': markSvg({ ...night, small: true }, 16),
  'mark-mono.svg': markSvg({ disk: 'currentColor', mono: true }),
  'lockup-day.svg': lockup(day),
  'lockup-night.svg': lockup(night),
  'lockup-mono.svg': lockup({ disk: 'currentColor', mono: true }),
};
for (const [name, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(BRAND, 'assets', name), svg + '\n');
  console.log(`✓ ${name}`);
}

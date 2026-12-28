// What every rendered page shares: fonts, tokens as CSS variables and the text classes.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { cssVariables } from './tokens.mjs';

const require = createRequire(import.meta.url);
const face = (family, file, extra = '') =>
  `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${fs.readFileSync(require.resolve(file)).toString('base64')}) format("woff2");font-weight:100 900;${extra}}`;

export const css = `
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
.display,.black{font-family:var(--font-family-display);font-weight:var(--font-weight-black);font-stretch:calc(var(--font-stretch-black) * 1%)}
.display{letter-spacing:var(--font-tracking-display);line-height:var(--font-leading-display)}
.black{letter-spacing:-.05em}
.name{font:var(--font-weight-bold) 18px var(--font-family-display);font-stretch:calc(var(--font-stretch-bold) * 1%)}
.meta{font:var(--font-weight-regular) 14px var(--font-family-mono)}`;

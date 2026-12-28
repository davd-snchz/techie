#!/usr/bin/env node
// Fails when a colour pair the brand relies on loses its contrast (WCAG 2.2).
import { STEPS, stepColor, tokens } from './lib/tokens.mjs';

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = 4.5, SHAPE = 3;
const pairs = [];
for (const mode of ['day', 'night']) {
  const role = (name) => tokens[`role.${mode}.${name}`];
  for (const bg of ['bg', 'bg-subtle']) {
    pairs.push([`${mode}: text on ${bg}`, role('text'), role(bg), TEXT]);
    pairs.push([`${mode}: text-muted on ${bg}`, role('text-muted'), role(bg), TEXT]);
    pairs.push([`${mode}: focus on ${bg}`, role('focus'), role(bg), SHAPE]);
  }
  pairs.push([`${mode}: on-action on action`, role('on-action'), role('action'), TEXT]);
}
for (const step of STEPS) {
  pairs.push([`text on time.${step}`, tokens['role.on-time'], stepColor(step), TEXT]);
  pairs.push([`day: outline around time.${step}`, tokens['role.day.outline'], stepColor(step), SHAPE]);
  for (const bg of ['bg', 'bg-subtle']) pairs.push([`night: time.${step} on ${bg}`, stepColor(step), tokens[`role.night.${bg}`], SHAPE]);
}

let failed = 0;
for (const [name, a, b, min] of pairs) {
  const ratio = contrast(a, b);
  if (ratio < min) failed++;
  console.log(`${ratio >= min ? '✓' : '✗'} ${ratio.toFixed(1).padStart(4)}:1  (min ${min})  ${name}`);
}
if (failed) {
  console.error(`${failed} pairs below the minimum.`);
  process.exit(1);
}

// Reads brand/tokens.json, resolves its aliases and offers it as values and as CSS variables.
import fs from 'node:fs';
import path from 'node:path';

export const BRAND = path.resolve(import.meta.dirname, '../..');
const raw = JSON.parse(fs.readFileSync(path.join(BRAND, 'tokens.json'), 'utf8'));

function resolve(value) {
  const alias = typeof value === 'string' && value.match(/^\{(.+)\}$/);
  if (!alias) return value;
  const target = alias[1].split('.').reduce((node, key) => node?.[key], raw);
  if (target?.$value === undefined) throw new Error(`Unknown token: ${value}`);
  return resolve(target.$value);
}

/** Flat map: 'time.now.color' -> '#…' */
export const tokens = {};
(function walk(node, trail) {
  if (node.$value !== undefined) tokens[trail.join('.')] = resolve(node.$value);
  else for (const [key, child] of Object.entries(node)) if (!key.startsWith('$')) walk(child, [...trail, key]);
})(raw, []);

const css = (value) => (Array.isArray(value) ? value.map((v) => (/\s/.test(v) ? `"${v}"` : v)).join(',') : value);
export const cssVariables = Object.entries(tokens)
  .filter(([name]) => !name.startsWith('motion.'))
  .map(([name, value]) => `--${name.replaceAll('.', '-')}:${css(value)};`)
  .join('');

/** The steps of time, from the closest to the furthest. */
const STEPS = ['now', 'week', 'month', 'far'];
export const stepFor = (days) => STEPS.find((step) => days <= (tokens[`time.${step}.max-days`] ?? Infinity));
/** Red is only for the last week. */
export const isUrgent = (days) => days <= tokens['time.week.max-days'];
export const starSize = (days) => parseFloat(tokens[`time.${stepFor(days)}.star`]);

/** Colours of one surface, 'day' or 'night'. */
export const surface = (mode) => ({
  mode,
  bg: tokens[`role.${mode}.bg`],
  panel: tokens[`role.${mode}.panel`],
  text: tokens[`role.${mode}.text`],
  muted: tokens[`role.${mode}.text-muted`],
  line: tokens[`role.${mode}.border`],
  urgent: tokens[`role.${mode}.urgent`],
});

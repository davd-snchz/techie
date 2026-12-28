// Sharp shapes: stars, bursts and blades. Every function returns SVG markup.
export const f = (n) => +n.toFixed(2);
const RAD = Math.PI / 180;
export const polar = (x, y, r, degrees) => [x + r * Math.cos(degrees * RAD), y + r * Math.sin(degrees * RAD)];
export const at = (x, y, r, degrees) => polar(x, y, r, degrees).map(f).join(' ');

/** Repeatable random numbers from 0 to 1. */
export const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Star of straight needles. `minor` adds shorter points between the main ones. */
export function star(x, y, r, attrs, { points = 4, waist = 0.14, minor = 0, turn = -90 } = {}) {
  const n = minor ? points * 2 : points;
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i * 360) / n;
    p.push(at(x, y, minor && i % 2 ? r * minor : r, a), at(x, y, r * waist, a + 180 / n));
  }
  return `<path d="M${p.join('L')}Z" ${attrs}/>`;
}

/** An Event: a burst of fourteen points with a star cut out of it. */
export const burst = (x, y, r, fg, bg) =>
  star(x, y, r, `fill="${fg}"`, { points: 14, waist: 0.55 }) + star(x, y, r * 0.4, `fill="${bg}"`, { waist: 0.2 });

/** The check of an Opportunity that is already applied to. */
export const check = (x, y, fg, size = 1) =>
  `<path transform="translate(${f(x)} ${f(y)}) scale(${size})" d="M-13 1L-5 10L13 -14L-6 1Z" fill="${fg}"/>`;

/** Diagonal hatching for what is not open yet. */
export const hatch = (id, fg, bg) =>
  `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="7" height="7" fill="${bg}"/><rect width="2" height="7" fill="${fg}"/></pattern>`;

/** Rays that leave a circle, uneven like speed lines. */
export function rays(x, y, from, to, count, attrs) {
  let d = '';
  for (let i = 0; i < count; i++) d += `M${at(x, y, from, (i * 360) / count)}L${at(x, y, to * (1 - 0.12 * ((i * 7) % 5)), (i * 360) / count)}`;
  return `<path d="${d}" fill="none" ${attrs}/>`;
}

// The mark: a spiral of time falling into the Black Hole. Five arcs, one per step of
// time, each longer than the next one. Drawn on a 64 unit square.
import { STEPS, stepColor, tokens } from './tokens.mjs';

const PHI = (1 + Math.sqrt(5)) / 2;
/** Centre of the disk. Off the middle of the square, so that the whole spiral is centred. */
export const CENTRE = { x: 27, y: 29 };
const point = (r, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return `${(CENTRE.x + r * Math.cos(a)).toFixed(2)} ${(CENTRE.y + r * Math.sin(a)).toFixed(2)}`;
};

/** Arcs of the spiral as closed paths, from the far end to the near end. */
function arcs(count) {
  const [start, sweep, outer, inner, thick, thin] = [-40, 300, 31, 19, 14.5, 6];
  const lengths = Array.from({ length: count }, (_, i) => PHI ** ((count - 1 - i) * 0.7));
  const total = lengths.reduce((a, b) => a + b);
  const n = 32;
  let from = 0;
  return lengths.map((length) => {
    const to = from + length / total;
    const edge = [], back = [];
    for (let k = 0; k <= n; k++) {
      const u = from + ((to - from) * k) / n;
      const r = outer * (inner / outer) ** u;
      const half = (thick * (thin / thick) ** u) / 2;
      edge.push(point(r + half, start + sweep * u));
      back.unshift(point(r - half, start + sweep * u));
    }
    from = to;
    return `M${edge.join('L')}L${back.join('L')}Z`;
  });
}

/** The shapes of the mark. `small` keeps three steps, for 24 px and below; `mono` is one arc. */
export function markShapes({ disk, small = false, mono = false }) {
  const steps = mono ? ['far'] : small ? ['far', 'month', 'now'] : STEPS;
  const paths = arcs(steps.length).map((d, i) => `<path d="${d}" fill="${mono ? disk : stepColor(steps[i])}"/>`);
  return `${paths.join('')}<circle cx="${CENTRE.x}" cy="${CENTRE.y}" r="${small ? 15.5 : 15}" fill="${disk}"/>`;
}

export const markSvg = (options, size = 64) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Techie">${markShapes(options)}</svg>`;

export const day = { disk: tokens['color.ink'] };
export const night = { disk: tokens['color.paper'] };

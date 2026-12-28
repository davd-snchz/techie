// The mark: a burst, the shape of an Event, with today's star cut out of it and one
// red point, the date that comes next. Drawn on a 64 unit square.
import { at, star } from './shapes.mjs';
import { surface } from './tokens.mjs';

const C = 32, R = 31;

/** `small` has eight points and a plain star, for 24 px and below. The star is a real hole. */
export function markShapes({ body, point, small = false }) {
  const points = small ? 8 : 14, waist = small ? 0.62 : 0.6, step = 360 / points;
  const outline = [];
  for (let i = 0; i < points; i++) outline.push(at(C, C, R, -90 + i * step), at(C, C, R * waist, -90 + (i + 0.5) * step));
  const hole = star(C, C, R * (small ? 0.56 : 0.6), '', small ? { waist: 0.3 } : { waist: 0.17, minor: 0.45 }).match(/d="([^"]+)"/)[1];
  // The red point reaches the centre; the hole is cut from it too.
  const next = `M${at(C, C, R, -90 + step)}L${at(C, C, R * waist, -90 + step / 2)}L${at(C, C, 0, 0)}L${at(C, C, R * waist, -90 + step * 1.5)}Z`;
  const id = `hole-${small ? 's' : 'l'}`;
  return `<mask id="${id}"><rect width="64" height="64" fill="#fff"/><path d="${hole}" fill="#000"/></mask><g mask="url(#${id})"><path d="M${outline.join('L')}Z" fill="${body}"/><path d="${next}" fill="${point}"/></g>`;
}

export const markSvg = (options, size = 64) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Techie">${markShapes(options)}</svg>`;

const colours = ({ text, urgent }) => ({ body: text, point: urgent });
export const day = colours(surface('day'));
export const night = colours(surface('night'));
export const mono = { body: 'currentColor', point: 'currentColor' };

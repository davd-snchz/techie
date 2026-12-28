// Illustration language: windows, events, the Timeline and the Galaxy.
// These drawings show the brand in use. They are not the design of the interface.
import { stepColor, stepFor, tokens } from './tokens.mjs';
import { CENTRE, markShapes } from './mark.mjs';

const PHI = (1 + Math.sqrt(5)) / 2;
const f = (n) => +n.toFixed(2);
const role = (mode, name) => tokens[`role.${mode}.${name}`];
const px = (name) => parseFloat(tokens[name]);

/** One date as a Star. kind: 'window' (ring), 'event' (disk), 'unopened' (dashed), 'applied' (check), 'discarded' (struck), 'passed' (dot). */
export function star(kind, { x, y, r, days, mode }) {
  const at = `cx="${f(x)}" cy="${f(y)}"`;
  const outline = mode === 'day' ? px('border.outline') : 0;
  const muted = role(mode, 'text-muted');
  const color = days === undefined ? muted : stepColor(stepFor(days));
  const w = r * 0.5;
  if (kind === 'event') return `<circle ${at} r="${f(r)}" fill="${color}" stroke="${role(mode, 'outline')}" stroke-width="${outline}"/>`;
  if (kind === 'window')
    return `<circle ${at} r="${f(r - w / 2)}" fill="${role(mode, 'bg')}"/>${outline ? `<circle ${at} r="${f(r - w / 2)}" fill="none" stroke="${role(mode, 'outline')}" stroke-width="${f(w + outline)}"/>` : ''}<circle ${at} r="${f(r - w / 2)}" fill="none" stroke="${color}" stroke-width="${f(w - outline)}"/>`;
  if (kind === 'unopened') return `<circle ${at} r="${f(r - 1)}" fill="${role(mode, 'bg')}" stroke="${muted}" stroke-width="2" stroke-dasharray="${f(r * 0.45)} ${f(r * 0.33)}"/>`;
  if (kind === 'applied')
    return `<circle ${at} r="${f(r - 1)}" fill="${role(mode, 'bg')}" stroke="${role(mode, 'text')}" stroke-width="2"/><path d="M${f(x - r * 0.42)} ${f(y + r * 0.02)}l${f(r * 0.3)} ${f(r * 0.32)}l${f(r * 0.54)} ${f(-r * 0.64)}" fill="none" stroke="${role(mode, 'text')}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (kind === 'discarded')
    return `<circle ${at} r="${f(r - 1)}" fill="${role(mode, 'bg')}" stroke="${muted}" stroke-width="1"/><path d="M${f(x - r * 0.95)} ${f(y + r * 0.95)}L${f(x + r * 0.95)} ${f(y - r * 0.95)}" stroke="${muted}" stroke-width="1"/>`;
  return `<circle ${at} r="${f(r * 0.28)}" fill="${muted}"/>`;
}

/** The Galaxy: four copies of one golden-ratio curve, with the Black Hole in the centre. */
export function galaxy(size, items) {
  const c = size / 2, hole = size * 0.075, edge = size * 0.47;
  const place = (days, arm) => {
    const u = Math.log(1 + days) / Math.log(366);
    const r = hole * 1.75 * (edge / (hole * 1.75)) ** u;
    const a = (Math.log(r / hole) / Math.log(PHI)) * (Math.PI / 2) + (arm * Math.PI) / 2;
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
  };
  let out = '';
  for (let arm = 0; arm < 4; arm++) {
    const p = Array.from({ length: 121 }, (_, i) => place(366 ** (i / 120) - 1, arm)).map(({ x, y }) => `${f(x)} ${f(y)}`);
    out += `<path d="M${p.join('L')}" fill="none" stroke="${role('night', 'border')}" stroke-width="${f(size / 480)}"/>`;
  }
  for (const { arm, dates } of items) {
    const p = dates.map((d) => place(d.days, arm));
    if (p.length > 1) out += `<path d="M${p.map(({ x, y }) => `${f(x)} ${f(y)}`).join('L')}" fill="none" stroke="${role('night', 'text-muted')}" stroke-width="${f(size / 480)}"/>`;
    dates.forEach((d, i) => (out += star(d.kind, { ...p[i], r: d.r ?? size * 0.02, days: d.days, mode: 'night' })));
  }
  const s = (hole * 2.2) / 64;
  out += `<circle cx="${c}" cy="${c}" r="${f(hole * 1.3)}" fill="${role('night', 'bg')}"/><g transform="translate(${f(c - CENTRE.x * s)} ${f(c - CENTRE.y * s)}) scale(${f(s)})">${markShapes({ disk: tokens['color.paper'] })}</g>`;
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">${out}</svg>`;
}

/** Bars over a scale of days: hollow for an Application Window, solid for an Event. */
export function timeline(w, rows, { mode = 'day', span = 100, rowHeight = 64, zoom = 1 } = {}) {
  const left = 14, x = (d) => left + (d / span) * (w - left - 14), h = rows.length * rowHeight + 24;
  let out = `<line x1="${left}" y1="0" x2="${left}" y2="${h}" stroke="${role(mode, 'text')}" stroke-width="3"/>`;
  rows.forEach((row, i) => {
    const y = i * rowHeight + rowHeight * 0.62, b = 20;
    out += `<line x1="${left + 1.5}" y1="${y}" x2="${f(x(row.dates.at(-1).to))}" y2="${y}" stroke="${role(mode, 'border')}" stroke-width="2"/>`;
    for (const d of row.dates) {
      const x1 = x(d.from), width = Math.max(x(d.to) - x1, b);
      const box = `x="${f(x1)}" y="${y - b / 2}" width="${f(width)}" height="${b}" rx="${b / 2}"`;
      const color = stepColor(stepFor(d.days)), t = px('border.window');
      const outline = mode === 'day' ? px('border.outline') : 0;
      const bg = role(mode, 'bg');
      if (d.kind === 'event') out += `<rect ${box} fill="${color}" stroke="${role(mode, 'outline')}" stroke-width="${outline}"/>`;
      else if (d.kind === 'window') {
        out += `<rect ${box} fill="${color}" stroke="${role(mode, 'outline')}" stroke-width="${outline}"/>`;
        out += `<rect x="${f(x1 + t)}" y="${y - b / 2 + t}" width="${f(Math.max(width - 2 * t, 0))}" height="${b - 2 * t}" rx="${b / 2 - t}" fill="${bg}" stroke="${role(mode, 'outline')}" stroke-width="${outline}"/>`;
      } else if (d.kind === 'unopened') out += `<rect ${box} fill="${bg}" stroke="${role(mode, 'text-muted')}" stroke-width="2" stroke-dasharray="7 5"/>`;
      else out += star('applied', { x: x1 + b / 2, y, r: b / 2 + 2, mode });
    }
    out += `<text x="${left + 18}" y="${y - 19}" font-family="var(--font-family-text)" font-weight="500" font-size="15" fill="${role(mode, 'text')}">${row.name}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="${w * zoom}" height="${h * zoom}" aria-hidden="true">${out}</svg>`;
}

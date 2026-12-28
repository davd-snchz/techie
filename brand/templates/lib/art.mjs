// The Timeline and the Galaxy, drawn with the brand. Both take any list of Opportunities
// and place it on their own. They show the look; the prototypes decide scale and interaction.
import { at, burst, check, f, hatch, polar, random, star } from './shapes.mjs';
import { isUrgent, starSize, surface, tokens } from './tokens.mjs';
import { core, date, days, eventDates, exact, monthName, nextMonth, sentence, situation, today } from './words.mjs';

const text = (x, y, content, cls, fill, extra = '') => `<text x="${f(x)}" y="${f(y)}" class="${cls}" fill="${fill}" ${extra}>${content}</text>`;
const halo = (colour) => `stroke="${colour}" stroke-width="8" stroke-linejoin="round" paint-order="stroke"`;
const outline = tokens['border.outline'];
const LAST = 95;
/** Every drawing has its own hatching, so that hiding one never empties another. */
let drawings = 0;

/** The star of a closing date: it grows, gains points and turns red as it gets closer. */
export const closing = (x, y, left, c) =>
  star(x, y, starSize(left), `fill="${isUrgent(left) ? c.urgent : c.text}"`, isUrgent(left) ? { waist: 0.12, minor: 0.42 } : { waist: 0.12 });

/** How the blade of an Application Window is filled in each situation. */
export function bladeStyle(kind, c, hatchId) {
  if (kind === 'closing') return `fill="${c.urgent}"`;
  if (kind === 'open') return `fill="${c.text}"`;
  if (kind === 'unopened') return `fill="url(#${hatchId})" stroke="${c.text}" stroke-width="${outline}"`;
  if (kind === 'applied') return `fill="${c.bg}" stroke="${c.text}" stroke-width="${outline}"`;
  return `fill="${c.bg}" stroke="${c.muted}" stroke-width="1"`;
}

/** A straight Application Window: thick when it opens, a point when it closes. */
export const blade = (x1, x2, y, attrs, half = 13) =>
  `<path d="M${f(x1)} ${y - half}L${f(Math.max(x2, x1 + half * 2))} ${y}L${f(x1 + half * 0.95)} ${y + half}L${f(x1 + half * 0.55)} ${y + half * 0.12}Z" ${attrs}/>`;

const eventColour = (o, c) => (['closed', 'discarded', 'passed'].includes(situation(o)) ? c.muted : c.text);
/** Red never reaches an Event: a close one grows instead. */
export const eventSize = (o) => (o.event[0] <= tokens['time.week.max-days'] ? 27 : 21);

const FIRST = -7, LANE = 82, NEAR = 104;

/** Timeline over `width` px. Returns the drawing and its height. */
export function timeline({ mode = 'day', lang = 'en', items = core, width = 1600, last: end = LAST } = {}) {
  const c = surface(mode), id = `hatch-line-${mode}-${drawings++}`;
  const x = (d) => 104 + ((Math.max(d, FIRST) - FIRST) / (end - FIRST)) * (width - 206);
  const wide = (words, size) => words.length * size;
  const shown = items
    .filter((o) => !['vague', 'passed', 'discarded'].includes(situation(o)) && (o.window?.[1] ?? o.event[0]) <= end)
    .map((o) => {
      const kind = situation(o), own = o.window && kind !== 'closed';
      const start = x(own ? o.window[0] : o.event[0]);
      const tip = own ? x(o.window[1]) : start;
      const eventX = o.event && x(Math.max(o.event[0], 0));
      const meta = kind === 'closing' ? sentence(o, lang) + (o.window[1] > 0 ? ` · ${exact(o, lang)}` : '') : `${sentence(o, lang)} · ${exact(o, lang)}`;
      const offset = own ? 0 : o.event[1] > o.event[0] ? 60 : 36;
      let edge = Math.max(start + offset + wide(o[lang], 11.6), start + offset + wide(meta, 8.5), tip + (kind === 'closing' ? 60 : 20));
      if (own && o.event) edge = Math.max(edge, eventX + 40 + wide(eventDates(o.event, lang), 8.5));
      return { o, kind, own, start, tip, eventX, meta, offset, end: edge };
    })
    .sort((a, b) => b.start - a.start || a.end - b.end);

  // Each one takes the closest free lane, above or below, that no branch crosses.
  const placed = [];
  const lean = (lane) => (NEAR + lane * LANE) * 0.2;
  const cuts = (far, near) => {
    const branch = far.start - lean(far.lane) + lean(near.lane);
    return far.lane > near.lane && branch > near.start - 10 && branch < near.end;
  };
  const crosses = (a, b) => a.side === b.side && ((a.lane === b.lane && a.start - 24 < b.end && b.start - 24 < a.end) || cuts(a, b) || cuts(b, a));
  for (const item of shown) {
    search: for (let lane = 0; ; lane++)
      for (const side of placed.length % 2 ? [1, -1] : [-1, 1]) {
        Object.assign(item, { lane, side });
        if (!placed.some((other) => crosses(item, other))) break search;
      }
    placed.push(item);
  }
  const reach = (side) => {
    const lanes = placed.filter((i) => i.side === side).map((i) => i.lane);
    return lanes.length ? NEAR + Math.max(...lanes) * LANE : 24;
  };
  const axis = reach(-1) + 52, height = axis + reach(1) + 52, now = x(0);

  let out = `<defs>${hatch(id, c.text, c.bg)}</defs><path d="M0 ${axis - 8}H${f(now)}L${width} ${axis}L${f(now)} ${axis + 8}H0Z" fill="${c.text}"/>`;
  for (let d = 1; d < end; d++) {
    const week = d % 7 === 0, w = week ? 1.8 : 0.6;
    out += `<path d="M${f(x(d) - w)} ${axis - 4}L${f(x(d))} ${axis - (week ? 20 : 11)}L${f(x(d) + w)} ${axis - 4}Z" fill="${c.text}"/>`;
    if (d % 14 === 0) out += text(x(d), axis + 25, date(d, lang, { weekday: false }), 'meta', c.muted, `${halo(c.bg)} text-anchor="middle"`);
  }
  for (let d = nextMonth(0); d < end; d = nextMonth(d)) out += text(x(d), axis - 28, monthName(d, lang), 'name', c.muted, `${halo(c.bg)} text-anchor="middle" style="font-size:14px"`);

  for (const { o, kind, own, start, tip, eventX, meta, offset, lane, side } of placed) {
    const y = axis + side * (NEAR + lane * LANE), urgent = kind === 'closing', ink = kind === 'closed' ? c.muted : c.text;
    out += `<path d="M${f(start - lean(lane) - 4)} ${axis}L${f(start)} ${y}L${f(start - lean(lane) + 4)} ${axis}Z" fill="${urgent ? c.urgent : ink}"/>`;
    if (own) {
      out += blade(start, tip, y, bladeStyle(kind, c, id));
      let end = tip + 6;
      if (kind === 'applied') { out += check(tip + 20, y, c.text, 0.8); end = tip + 40; }
      if (urgent && o.window[1] > 0) { out += text(tip + 12, y + 14, o.window[1], 'black', c.urgent, 'font-size="40"'); end = tip + 54; }
      if (urgent && o.window[1] === 0) { out += closing(tip + 30, y, 0, c); end = tip + 80; }
      if (o.event) {
        out += `<path d="M${f(end)} ${y}H${f(eventX)}" stroke="${c.text}" stroke-width="${outline}"/>` + burst(eventX, y, eventSize(o), c.text);
        out += text(eventX + 32, y + 5, eventDates(o.event, lang), 'meta', c.muted, halo(c.bg));
      }
    } else {
      const last = x(o.event[1]);
      if (o.event[1] > o.event[0]) out += `<path d="M${f(eventX)} ${y - 9}L${f(Math.max(last, eventX + 50))} ${y}L${f(eventX)} ${y + 9}Z" fill="${ink}"/>`;
      out += burst(eventX, y, eventSize(o), eventColour(o, c));
    }
    const tx = own ? start : eventX + offset;
    out += text(tx, own ? y - 21 : y - 3, o[lang], 'name', kind === 'closed' ? c.muted : c.text, halo(c.bg)) + text(tx, own ? y + 33 : y + 17, meta, 'meta', urgent ? c.urgent : c.muted, halo(c.bg));
  }
  const tag = today[lang].length * 13 + 30;
  out += star(now, axis, 48, `fill="${c.text}" stroke="${c.bg}" stroke-width="8" paint-order="stroke"`, { waist: 0.16, minor: 0.5 });
  out += `<path d="M${f(now - tag / 2 + 4)} ${axis + 36}h${tag}l-8 24h${-tag}Z" fill="${c.text}"/>` + text(now, axis + 54, today[lang], 'black', c.bg, 'font-size="15" text-anchor="middle"');
  return { svg: out, width, height };
}

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * Galaxy around (0, 0). `reach` is the radius of the last day.
 * `label` decides which names are written: all of them, or only what is close.
 * `counts` writes the days left instead of the names, for narrow screens.
 */
export function galaxy({ mode = 'night', lang = 'en', items = core, reach = 560, label = () => true, counts = false, selected, bound = reach * 1.4 } = {}) {
  const c = surface(mode), id = `hatch-galaxy-${mode}-${drawings++}`;
  const hole = reach * 0.17, first = hole * 1.4;
  const radius = (d) => first * (reach / first) ** (Math.log(1 + Math.max(Math.min(d, LAST), 0)) / Math.log(LAST + 1));
  const angle = (r, arm) => arm * 90 + (Math.log(r / hole) / Math.log(PHI)) * 90;
  const place = (d, arm) => polar(0, 0, radius(d), angle(radius(d), arm));
  /** A blade that follows the curve, thick at the first radius and sharp at the second. */
  const curve = (from, to, arm, thick, attrs) => {
    const edge = [], back = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, r = from * (to / from) ** u, half = (thick * (1 - u)) / 2;
      edge.push(at(0, 0, r + half, angle(r, arm)));
      back.unshift(at(0, 0, r - half, angle(r, arm)));
      if (i % 2 === 0) taken.push(polar(-half - 3, -half - 3, r, angle(r, arm)).concat(half * 2 + 6, half * 2 + 6));
    }
    return `<path d="M${edge.join('L')}L${back.join('L')}Z" ${attrs}/>`;
  };

  // What an Opportunity covers on its curve, from the Black Hole outwards.
  const span = (o) => {
    const kind = situation(o);
    if (['vague', 'passed', 'discarded'].includes(kind)) return null;
    if (kind === 'closing' || kind === 'open') return [0, o.event ? o.event[0] : o.window[1]];
    if (kind === 'unopened') return [o.window[0], o.event ? o.event[0] : o.window[1]];
    return o.event ? [Math.max(o.event[0], 0), Math.max(o.event[0], 0)] : [o.window[1], o.window[1]];
  };
  const arms = [[], [], [], []], placed = [];
  const size = 46;
  for (const o of items.map((o) => ({ o, s: span(o) })).filter(({ s }) => s).sort((a, b) => a.s[0] - b.s[0] || b.s[1] - a.s[1])) {
    const from = radius(o.s[0]) - (o.s[0] ? size : 0), to = radius(o.s[1]) + size;
    const room = arms.map((taken) => taken.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0));
    const arm = room.indexOf(Math.min(...room));
    arms[arm].push([from, to]);
    placed.push({ ...o, arm });
  }

  let out = `<defs>${hatch(id, c.text, c.bg)}</defs>`, names = '';
  const taken = [[-hole, -hole, hole * 2, hole * 2]], waiting = [];
  const overlap = ([a, b, w, h]) => taken.reduce((sum, [p, q, u, v, weight = 1]) => sum + weight * Math.max(0, Math.min(a + w, p + u) - Math.max(a, p)) * Math.max(0, Math.min(b + h, q + v) - Math.max(b, q)), 0);
  /** Writes a name on the side of its Star where it covers the least. */
  const name = ([x, y], title, detail, colour) => {
    if (counts) {
      names += text(x + (x < 0 ? -14 : 14), y - 12, title, 'black', colour, `${halo(c.bg)} font-size="28" text-anchor="${x < 0 ? 'end' : 'start'}"`);
      return;
    }
    const words = title.length > 34 ? title.slice(0, 32).trimEnd() + '…' : title;
    const w = Math.max(words.length * 11.6, detail.length * 8.5);
    const sides = [];
    for (const dy of [-6, 24, -38, 52, -66, 80, -94]) for (const gap of [36, 52]) sides.push([gap, dy, 'start'], [-gap, dy, 'end']);
    sides.push([0, 56, 'middle'], [0, -62, 'middle']);
    const box = ([dx, dy, side]) => [x + dx - (side === 'end' ? w : side === 'middle' ? w / 2 : 0), y + dy - 16, w, 40];
    const cost = (s) => overlap(box(s)) + Math.max(0, Math.abs(box(s)[0] + w / 2) + w / 2 - bound) * 200;
    const spot = sides.reduce((best, s) => (cost(s) < cost(best) ? s : best));
    taken.push([...box(spot), 5]);
    const [dx, dy, side] = spot, extra = `${halo(c.bg)} text-anchor="${side}"`;
    names += text(x + dx, y + dy, words, 'name', c.text, extra) + text(x + dx, y + dy + 20, detail, 'meta', colour, extra);
  };
  // Only what helps to read: three distances, and nothing else behind the Stars.
  for (const [d, where] of [[7, 42], [30, 35], [90, 100]]) {
    const r = radius(d), [lx, ly] = polar(0, 0, r, where);
    out += `<circle r="${f(r)}" fill="none" stroke="${c.line}"/>`;
    names += text(lx, ly + 5, days(d, lang), 'meta', c.muted, `${halo(c.bg)} text-anchor="middle"`);
    taken.push([lx - 34, ly - 10, 68, 20]);
  }
  const points = {};
  for (const { o, arm } of placed) {
    const kind = situation(o), dim = selected && selected !== o.id ? 'opacity=".38"' : '';
    let part = '';
    const stars = [];
    if (['closing', 'open', 'unopened'].includes(kind)) {
      const [opens, closes] = o.window;
      if (o.event) part += curve(radius(closes), radius(o.event[0]), arm, 7, `fill="${c.text}"`);
      part += curve(kind === 'unopened' ? radius(opens) : hole * 0.9, radius(closes), arm, 30, bladeStyle(kind, c, id));
      if (kind === 'unopened') part += star(...place(opens, arm), 17, `fill="${c.bg}" stroke="${c.text}" stroke-width="${outline}"`, { waist: 0.25 });
      part += closing(...place(closes, arm), closes, c);
      stars.push([place(kind === 'unopened' ? opens : closes, arm), counts ? closes || today[lang].toLowerCase() : o[lang], `${sentence(o, lang)}${closes > 0 ? ' · ' + exact(o, lang) : ''}`, kind === 'closing' ? c.urgent : c.muted]);
    }
    if (kind === 'applied' && !o.event) part += star(...place(o.window[1], arm), 20, `fill="${c.bg}" stroke="${c.text}" stroke-width="${outline}"`, { waist: 0.22 });
    if (o.event) {
      const p = place(o.event[0], arm), r = eventSize(o) + 4;
      if (o.event[1] > o.event[0] && o.event[0] > 0) part += curve(radius(o.event[0]), radius(o.event[1]) + 22, arm, 16, `fill="${eventColour(o, c)}"`);
      part += burst(...p, r, eventColour(o, c));
    }
    const last = o.event ? place(o.event[0], arm) : place(o.window[1], arm);
    if (kind === 'applied') part += check(last[0] + 34, last[1] - 26, c.text, 0.8);
    if (!stars.length) stars.push([last, o[lang], `${sentence(o, lang)} · ${exact(o, lang)}`, c.muted]);
    points[o.id] = stars[0][0];
    out += `<g ${dim}>${part}</g>`;
    for (const [px, py] of [stars[0][0], last]) taken.push([px - 28, py - 28, 56, 56]);
    if (label(o)) waiting.push(...stars);
  }
  waiting.forEach((s) => name(...s));
  return { svg: out + blackHole(hole, c) + names, points, radius: reach };
}

/** The Black Hole: always dark, with a torn edge, today's star and what has passed inside. */
export function blackHole(r, c) {
  const next = random(12), edge = [];
  for (let i = 0; i < 56; i++) edge.push(at(0, 0, r * (1.12 + next() ** 2 * 0.42), (i * 360) / 56 + 7), at(0, 0, r * 0.98, ((i + 0.5) * 360) / 56));
  const light = tokens['color.paper'];
  let out = `<path d="M${edge.join('L')}Z" fill="${c.text}"/><circle r="${f(r * 0.95)}" fill="${tokens['color.ink']}"/>`;
  for (let i = 0; i < 18; i++) out += star(...polar(0, 0, r * (0.4 + next() * 0.45), next() * 360), 3 + next() * 6, `fill="${light}" opacity="${f(0.3 + next() * 0.5)}"`, { waist: 0.2 });
  return out + star(0, 0, r * 0.5, `fill="${light}"`, { waist: 0.16, minor: 0.5 });
}

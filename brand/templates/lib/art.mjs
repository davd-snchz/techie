// The Timeline and the Galaxy, drawn with the brand. Both take any list of Opportunities
// and place it on their own. They show the look; the prototypes decide scale and interaction.
import { burst, check, f, hatch, polar, star } from './shapes.mjs';
import { isUrgent, starSize, surface, tokens } from './tokens.mjs';
import { byTimeLeft, core, date, days, eventDates, exact, isAhead, monthName, nextMonth, sentence, situation, today } from './words.mjs';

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

/** Red never reaches an Event: a close one grows instead. */
export const eventSize = (o) => (o.event[0] <= tokens['time.week.max-days'] ? 27 : 21);

const FIRST = -7;

/**
 * Timeline over `width` px. Returns the drawing and its height.
 * In the product nothing is written beside the shapes: the `selected` one stands on a tab with
 * the colours of the panel that speaks about it. `names` writes them all, for images out of the product.
 */
export function timeline({ mode = 'day', lang = 'en', items = core, width = 1600, last: end = LAST, names = false, selected } = {}) {
  const c = surface(mode), inverse = surface(mode === 'day' ? 'night' : 'day'), id = `hatch-line-${mode}-${drawings++}`;
  const lane0 = names ? 104 : 90, laneStep = names ? 82 : 46;
  const x = (d) => 104 + ((Math.max(d, FIRST) - FIRST) / (end - FIRST)) * (width - 206);
  const wide = (words, size) => words.length * size;
  const shown = items
    .filter((o) => isAhead(o) && (o.window?.[1] ?? o.event[0]) <= end)
    .map((o) => {
      const kind = situation(o), tail = o.event?.[1] > o.event?.[0];
      const start = x(o.window ? o.window[0] : o.event[0]);
      const tip = o.window ? Math.max(x(o.window[1]), start + 26) : start;
      const eventX = o.event && Math.max(x(Math.max(o.event[0], 0)), o.window ? tip + 44 : 0);
      const tailX = tail && Math.max(x(Math.min(o.event[1], end)), eventX + 50);
      const meta = `${sentence(o, lang)}${kind === 'closing' && o.window[1] === 0 ? '' : ` · ${exact(o, lang)}`}`;
      const offset = o.window ? 0 : tail ? 60 : 36;
      let edge = Math.max(tip + (kind === 'closing' ? 60 : kind === 'applied' ? 38 : 20), o.event ? (tailX || eventX) + 30 : 0);
      if (names) edge = Math.max(edge, start + offset + wide(o[lang], 11.6), start + offset + wide(meta, 8.5), o.window && o.event ? eventX + 40 + wide(eventDates(o.event, lang), 8.5) : 0);
      return { o, kind, start, tip, eventX, tailX, meta, offset, end: edge };
    })
    .sort((a, b) => b.start - a.start || a.end - b.end);

  // Each one takes the closest free lane, above or below, that no branch crosses.
  const placed = [];
  const lean = (lane) => (lane0 + lane * laneStep) * 0.2;
  const cuts = (far, near) => {
    const branch = far.start - lean(far.lane) + lean(near.lane);
    return far.lane > near.lane && branch > near.start - (near.o.window ? 10 : 34) && branch < near.end;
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
    return lanes.length ? lane0 + Math.max(...lanes) * laneStep : 24;
  };
  const axis = reach(-1) + 52, height = axis + reach(1) + 52, now = x(0);

  let out = `<defs>${hatch(id, c.text, c.bg)}${hatch(`${id}-on`, inverse.text, inverse.bg)}</defs><path d="M0 ${axis - 8}H${f(now)}L${width} ${axis}L${f(now)} ${axis + 8}H0Z" fill="${c.text}"/>`;
  for (let d = 1; d < end; d++) {
    const week = d % 7 === 0, w = week ? 1.8 : 0.6;
    out += `<path d="M${f(x(d) - w)} ${axis - 4}L${f(x(d))} ${axis - (week ? 20 : 11)}L${f(x(d) + w)} ${axis - 4}Z" fill="${c.text}"/>`;
    if (d % 14 === 0) out += text(x(d), axis + 25, date(d, lang, { weekday: false }), 'meta', c.muted, `${halo(c.bg)} text-anchor="middle"`);
  }
  for (let d = nextMonth(0); d < end; d = nextMonth(d)) out += text(x(d), axis - 28, monthName(d, lang), 'name', c.muted, `${halo(c.bg)} text-anchor="middle" style="font-size:14px"`);

  for (const { o, kind, start, tip, eventX, tailX, meta, offset, lane, side, end: edge } of placed) {
    const on = o.id === selected, s = on ? inverse : c;
    const y = axis + side * (lane0 + lane * laneStep), urgent = kind === 'closing', w = on ? 7 : 4;
    out += `<path d="M${f(start - lean(lane) - w)} ${axis}L${f(start)} ${y}L${f(start - lean(lane) + w)} ${axis}Z" fill="${urgent && !on ? c.urgent : c.text}"/>`;
    if (on) out += `<path d="M${f(start - (o.window ? 12 : 40))} ${y - 25}H${f(edge + 14)}l-9 50H${f(start - (o.window ? 21 : 49))}Z" fill="${c.text}"/>`;
    if (o.window) {
      out += blade(start, tip, y, bladeStyle(kind, s, on ? `${id}-on` : id));
      let from = tip + 6;
      if (kind === 'applied') { out += check(tip + 20, y, s.text, 0.8); from = tip + 40; }
      if (urgent && names && o.window[1] > 0) { out += text(tip + 12, y + 14, o.window[1], 'black', s.urgent, 'font-size="40"'); from = tip + 54; }
      if (urgent && o.window[1] === 0) { out += closing(tip + 30, y, names ? 0 : 5, s); from = tip + 80; }
      if (o.event) out += `<path d="M${f(from)} ${y}H${f(eventX)}" stroke="${s.text}" stroke-width="${outline}"/>`;
      if (o.event && names) out += text(eventX + 32, y + 5, eventDates(o.event, lang), 'meta', c.muted, halo(c.bg));
    }
    if (o.event) {
      if (tailX && !(names && o.window)) out += `<path d="M${f(eventX)} ${y - 9}L${f(tailX)} ${y}L${f(eventX)} ${y + 9}Z" fill="${s.text}"/>`;
      out += burst(eventX, y, Math.min(eventSize(o), names ? 27 : 23), s.text);
    }
    if (names) {
      const tx = o.window ? start : eventX + offset;
      out += text(tx, o.window ? y - 21 : y - 3, o[lang], 'name', c.text, halo(c.bg)) + text(tx, o.window ? y + 33 : y + 17, meta, 'meta', urgent ? c.urgent : c.muted, halo(c.bg));
    }
  }
  const tag = today[lang].length * 13 + 30;
  out += star(now, axis, 48, `fill="${c.text}" stroke="${c.bg}" stroke-width="8" paint-order="stroke"`, { waist: 0.16, minor: 0.5 });
  out += `<path d="M${f(now - tag / 2 + 4)} ${axis + 36}h${tag}l-8 24h${-tag}Z" fill="${c.text}"/>` + text(now, axis + 54, today[lang], 'black', c.bg, 'font-size="15" text-anchor="middle"');
  return { svg: out, width, height };
}

const PHI = (1 + Math.sqrt(5)) / 2, YEAR = 365;
/** Stars of the Galaxy grow as their date gets closer, on the same steps as time. */
const dot = (days) => (days <= 1 ? 30 : days <= 7 ? 24 : days <= 30 ? 15 : days <= 90 ? 10 : 7);

/** The Galaxy is a disc seen at a slant, with a little perspective: what is near looks larger. */
const TILT = 0.85, ROLL = -9 * (Math.PI / 180), CAMERA = 3.2;
const slant = ([x, y], reach) => {
  const s = CAMERA / (CAMERA - (y * Math.sin(TILT)) / reach), u = x * s, v = y * Math.cos(TILT) * s;
  return Object.assign([u * Math.cos(ROLL) - v * Math.sin(ROLL), u * Math.sin(ROLL) + v * Math.cos(ROLL)], { s });
};

/**
 * Galaxy in space around (0, 0), with `reach` as the radius of a year from now.
 * At rest each Opportunity is only the Star of its next date, on one of four golden curves.
 * `lines` draws those curves. How it moves is in `../galaxy/`.
 * The one in `selected` shows its blade, its thread and the rest of its Stars. `dim` fades the others.
 */
export function galaxy({ mode = 'night', lang = 'en', items = core, reach = 560, selected, dim = false, scale = true, lines: curves = true } = {}) {
  const c = surface(mode), id = `hatch-galaxy-${mode}-${drawings++}`, unit = Math.max(0.72, reach / 520);
  const hole = reach * 0.13, first = hole * 1.35;
  const radius = (d) => first + ((reach - first) * Math.log(1 + Math.min(d, YEAR))) / Math.log(1 + YEAR);
  const angle = (r, arm) => arm * 90 + (Math.log(r / hole) / Math.log(PHI)) * 90;
  const flat = (r, arm) => polar(0, 0, r, angle(r, arm));
  const on = (r, arm) => slant(flat(r, arm), reach);
  const path = (points) => points.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
  /** A blade that follows the curve, thick at the first radius and sharp at the second. */
  const curve = (from, to, arm, thick, attrs) => {
    const edge = [], back = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, r = from * (to / from) ** u, half = (thick * (1 - u)) / 2 + 0.6;
      const p = on(r, arm), q = on(r * 1.004, arm), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = (-(q[1] - p[1]) / l) * half * p.s, ny = ((q[0] - p[0]) / l) * half * p.s;
      edge.push([p[0] + nx, p[1] + ny]);
      back.unshift([p[0] - nx, p[1] - ny]);
    }
    return `<path d="M${path(edge)}L${path(back)}Z" ${attrs}/>`;
  };
  const mark = (type, [x, y], r, colour, urgent) =>
    type === 'event' ? burst(x, y, r * 0.8, colour) : type === 'opens' ? star(x, y, r, `fill="${c.bg}" stroke="${colour}" stroke-width="${outline}"`, { waist: 0.28 }) : star(x, y, r, `fill="${colour}"`, { waist: 0.16, minor: urgent ? 0.45 : 0 });
  /** The dates that are still ahead for the person. */
  const dates = (o) => {
    const kind = situation(o), list = [];
    if (kind === 'unopened') list.push(['opens', o.window[0]]);
    if (o.window && (kind !== 'applied' && kind !== 'running' || !o.event)) list.push(['closes', o.window[1]]);
    if (o.event) list.push(['event', Math.max(o.event[0], 0)]);
    return list;
  };

  let lines = `<defs>${hatch(id, c.text, c.bg)}</defs>`, stars = '', chosen = '';
  if (curves) for (let arm = 0; arm < 4; arm++) {
    const points = [];
    for (let r = hole; r < reach * 1.02; r *= 1.03) points.push(on(r, arm));
    lines += `<path d="M${path(points)}" fill="none" stroke="${c.line}" stroke-width="${outline}"/>`;
  }
  const spots = [], points = {};
  items.filter(isAhead).sort(byTimeLeft).forEach((o, i) => {
    const list = dates(o), [type, day] = list[0], size = dot(day) * unit, urgent = situation(o) === 'closing', colour = urgent ? c.urgent : c.text;
    // The arm with most room, and a small step outwards if it is still too close to another.
    let best;
    for (let push = 0; push < 9 && !(best?.gap > 1); push++)
      for (let k = 0; k < 4; k++) {
        const arm = (i + k) % 4, r = radius(day) + push * 7 * unit, p = on(r, arm);
        const gap = Math.min(9, ...spots.map((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) / (size + s.size + 4)));
        if (!best || gap > best.gap + 0.01) best = { p, r, arm, gap, size };
      }
    spots.push(best);
    points[o.id] = best.p;
    if (o.id !== selected) { stars += mark(type, best.p, size * best.p.s, colour, urgent); return; }
    const kind = situation(o), style = kind === 'unopened' ? bladeStyle(kind, c, id) : `fill="${colour}"`;
    let from = best.r;
    if (kind === 'unopened') {
      from = Math.max(radius(o.window[1]), best.r + 40 * unit);
      chosen += curve(best.r, from, best.arm, 24 * unit, style) + mark('closes', on(from, best.arm), 20 * unit, c.text);
    } else chosen += curve(hole, best.r, best.arm, 24 * unit, style);
    if (o.event && type !== 'event') {
      const to = Math.max(radius(Math.max(o.event[0], 0)), from + 40 * unit);
      chosen += curve(from, to, best.arm, 5 * unit, `fill="${c.text}"`) + mark('event', on(to, best.arm), 24 * unit, c.text);
    }
    chosen += mark(type, best.p, Math.max(size * 1.4, 28 * unit), colour, urgent);
    if (kind === 'applied') chosen += check(best.p[0] + 30 * unit, best.p[1] - 24 * unit, c.text, 0.8);
  });
  /** The ring of the Black Hole passes behind it and then in front. */
  const ringOf = (from, to) => `<path d="M${path(Array.from({ length: 46 }, (_, i) => slant(polar(0, 0, hole * 1.3, from + ((to - from) * i) / 45), reach)))}" fill="none" stroke="${c.text}" stroke-width="2"/>`;
  // The scale is written on one of the curves, so that no circle is needed.
  if (scale) for (const d of [7, 30, 90]) {
    const [x, y] = slant(polar(0, 0, radius(d), angle(radius(d), 0) + 45), reach);
    lines += text(x, y + 5, days(d, lang), 'meta', c.muted, `text-anchor="middle" style="font-size:12px"`);
  }
  return { svg: `${lines}<g${dim ? ' opacity=".45"' : ''}>${ringOf(180, 360)}${blackHole(hole * 0.8, c)}${ringOf(0, 180)}${stars}</g>${chosen}`, points, radius: reach };
}

/** The Black Hole: always dark, and empty. */
export const blackHole = (r, c) => `<circle r="${f(r)}" fill="${tokens['color.ink']}" stroke="${c.text}" stroke-width="2"/>`;

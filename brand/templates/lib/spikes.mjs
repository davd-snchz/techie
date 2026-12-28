// The Timeline of the product: every Opportunity is a spike on its next date, and only the one that speaks has a tag.
// It reads no file, so that the page in motion (../timeline/) runs these same functions in the browser.
import { burst, check, f, hatch, star } from './shapes.mjs';

export const LINE = { now: 190, slant: 0.2, full: 172, axis: 206, height: 404 }; // `full`: how far the spike that speaks reaches
const TEXT = 'var(--text)', BG = 'var(--bg)', LONGEST = 130;
const limit = (n, a, b) => Math.max(a, Math.min(b, n));
export const colourOf = (o) => (o.kind === 'closing' ? 'var(--urgent)' : TEXT);
/** Where a day is, with `zoom` px for each day. */
export const placeOf = (day, zoom) => LINE.now + day * zoom;
/** The closer the date, the longer the spike. */
export const reach = (o) => 58 + 92 * (1 - Math.min(1, Math.log(1 + o.n) / Math.log(200)));
/** Applications go above the line, and Events below it. */
export const sideOf = (o) => (['event', 'running'].includes(o.kind) || (o.kind === 'applied' && o.event) ? 1 : -1);

/** The tag at the end of a spike, with its date at (0, 0). Returns the drawing and how far it goes to each side. */
export function tagOf(o, zoom, pattern) {
  const B = 13;
  if (o.kind === 'unopened') {
    const w = limit((o.window[1] - o.window[0]) * zoom, 60, LONGEST);
    return [`<path d="M0 ${-B}L${w} 0L${B * 0.95} ${B}L${B * 0.55} 1.5Z" fill="url(#${pattern})" stroke="${TEXT}" stroke-width="1.5"/>`, -4, w];
  }
  if (sideOf(o) > 0) {
    const long = o.event[1] > o.event[0], r = o.n <= 7 ? 22 : 18, applied = o.kind === 'applied';
    return [(long ? `<path d="M0 -8L52 0L0 8Z" fill="${TEXT}"/>` : '') + burst(0, 0, r, TEXT) + (applied ? check(-r - 14, 1, TEXT, 0.8) : ''), applied ? -r - 26 : -r, long ? 52 : r];
  }
  const w = limit((o.window[1] - Math.max(o.window[0], -20)) * zoom, 56, LONGEST), today = o.n === 0, applied = o.kind === 'applied';
  const look = applied ? `fill="${BG}" stroke="${TEXT}" stroke-width="1.5"` : `fill="${colourOf(o)}"`;
  return [`<path d="M${-w} ${-B}L0 0L${-w + B * 0.95} ${B}L${-w + B * 0.55} 1.5Z" ${look}/>` + (today ? star(0, 0, 24, `fill="${colourOf(o)}"`, { waist: 0.12, minor: 0.42 }) : '') + (applied ? check(-w - 14, 1, TEXT, 0.8) : ''), applied ? -w - 26 : -w, today ? 24 : 4];
}

/** Hatched if it is not open yet, hollow once applied. The one that speaks is always solid. */
const fillOf = (o, on, pattern) => (on || !['unopened', 'applied'].includes(o.kind) ? colourOf(o) : o.kind === 'unopened' ? `url(#${pattern})` : BG);

/** Puts every Opportunity on its day. Those of the same day and side stand next to each other. */
export function plant(list, zoom) {
  const same = {}, many = {};
  for (const o of list) { const key = `${o.n} ${sideOf(o)}`; many[key] = (many[key] ?? 0) + 1; }
  return list.map((o) => {
    const side = sideOf(o), key = `${o.n} ${side}`, order = (same[key] = (same[key] ?? -1) + 1), to = placeOf(o.n, zoom) + order * (zoom > 60 ? Math.min(26, (zoom - 24) / many[key]) : 10), [, a, b] = tagOf(o, zoom, '');
    return { o, side, a, b, to, base: to, rest: reach(o), long: reach(o), bend: 0, tag: 1 };
  });
}
/** Where the tip is. The base never moves, and a spike that bends sideways also comes down, like grass. */
export function tip(i) {
  const all = i.long * Math.hypot(1, LINE.slant), dx = limit(i.long * LINE.slant + i.bend, -0.94 * all, 0.94 * all);
  return { dx, up: Math.sqrt(all * all - dx * dx) * (1 - 0.14 * Math.min(1, Math.abs(i.bend) / (all || 1)) ** 2) };
}
/** A point of the spike, from the base (0) to the tip (1): it leaves the line as it stood and bends on the way up. */
export function along(i, u, t = tip(i)) {
  const k = 2 * u * (1 - u), c = i.long * 0.5;
  return [k * c * LINE.slant + u * u * t.dx, k * c + u * u * t.up];
}
export function spike(i, on, pattern) {
  const half = on ? 7 : 5.5, one = [], two = [], t = tip(i), n = Math.abs(i.bend) > 0.5 ? 12 : 1;
  for (let j = 0; j <= n; j++) {
    const [dx, up] = along(i, j / n, t), w = half * (1 - j / n), y = f(LINE.axis + i.side * up);
    one.push(`${f(i.base + dx - w)} ${y}`);
    two.unshift(`${f(i.base + dx + w)} ${y}`);
  }
  return `<path d="M${one.join('L')}L${two.join('L')}Z" fill="${fillOf(i.o, on, pattern)}" ${on ? `stroke="${BG}" stroke-width="6" paint-order="stroke"` : `stroke="${colourOf(i.o)}" stroke-width="1.2"`}/>`;
}
/** The spike that speaks, with its tag at the end. */
export function speaking(i, zoom, pattern) {
  const grown = limit((i.long - i.rest) / (LINE.full - i.rest), 0, 1) * i.tag, t = tip(i), [tag] = tagOf(i.o, zoom, pattern);
  return spike(i, true, pattern) + `<g opacity="${f(grown)}" transform="translate(${f(i.base + t.dx)} ${f(LINE.axis + i.side * t.up)})"><g class="halo">${tag}</g>${tag}</g>`;
}

/** The whole drawing. `calendar` comes from words.mjs; `end` is the last day drawn. */
export function meadow(items, on, { zoom, calendar, end = calendar.last, pattern = 'hatch' }) {
  const { axis, now } = LINE, behind = `stroke="${BG}" stroke-width="7" paint-order="stroke"`;
  let out = `<defs>${hatch(pattern, TEXT, BG)}</defs>`, ticks = '';
  for (const i of items) if (i !== on) out += spike(i, false, pattern);
  for (let d = 1; d < end; d++) {
    const week = d % 7 === 0, w = week ? 1.8 : 0.6, x = placeOf(d, zoom);
    ticks += `M${f(x - w)} ${axis + 4}L${x} ${axis + (week ? 20 : 11)}L${f(x + w)} ${axis + 4}Z`;
    if (d % (zoom > 60 ? 1 : zoom > 20 ? 7 : 14) === 0) out += `<text x="${x}" y="${axis + 35}" class="line-day" text-anchor="middle" ${behind}>${zoom > 60 && calendar.named ? calendar.named[d] : calendar.days[d]}</text>`;
  }
  for (const [d, name] of calendar.months) if (d < end) out += `<text x="${placeOf(d, zoom) + 6}" y="${axis + 56}" class="line-month" ${behind}>${name}</text>`;
  const line = `<path d="${ticks}M0 ${axis - 8}H${now}L${placeOf(end, zoom)} ${axis - 1}V${axis + 1}L${now} ${axis + 8}H0Z" fill="${TEXT}"/>`, w = calendar.today.length * 12 + 36;
  out += line + (on ? speaking(on, zoom, pattern) + line : '');
  return out + star(now, axis, 42, `fill="${TEXT}" stroke="${BG}" stroke-width="7" paint-order="stroke"`, { waist: 0.16, minor: 0.5 }) + `<path d="M${now - w / 2 + 4} ${axis + 34}h${w}l-8 24h${-w}Z" fill="${TEXT}"/><text x="${now}" y="${axis + 52}" class="line-now" text-anchor="middle">${calendar.today}</text>`;
}

/** The same spike on a phone, where the line runs down the left edge. */
export function lying(o, on, pattern) {
  const [tag, a] = tagOf(o, 3.2, pattern), long = on ? 172 : reach(o) * 1.2 - 24;
  return `<svg width="100%" height="44" aria-hidden="true"><defs>${hatch(pattern, TEXT, BG)}</defs><path d="M0 11L${f(long)} 25L0 ${on ? 29 : 23}Z" fill="${fillOf(o, on, pattern)}" stroke="${colourOf(o)}" stroke-width="1.2"/>${on ? `<g transform="translate(${f(long + 8 - a)} 22)">${tag}</g>` : ''}</svg>`;
}
/** The rows of the phone, grouped by month. `row` draws each Opportunity. */
export function stemRows(list, calendar, row) {
  let group = '', last = 0, out = '';
  for (const o of list) {
    const running = o.kind === 'running', name = running ? calendar.running : o.n <= 7 ? calendar.week : calendar.months.filter(([d]) => d <= o.n).at(-1)?.[1] ?? calendar.month;
    if (!running && o.n - last >= 21) out += `<li class="head gap">${calendar.nothing.replace('#', Math.floor((o.n - last) / 7))}</li>`;
    if (name !== group) out += `<li class="head">${(group = name)}</li>`;
    if (!running) last = o.n;
    out += `<li>${row(o)}</li>`;
  }
  return out;
}

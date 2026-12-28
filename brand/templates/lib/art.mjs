// The Timeline and the Galaxy, drawn with the brand.
// They show how the brand looks in use. Scale and interaction are decided by the prototypes.
import { at, burst, check, f, hatch, polar, random, star } from './shapes.mjs';
import { isUrgent, starSize, surface, tokens } from './tokens.mjs';
import { date, sample, words } from './words.mjs';

const text = (x, y, content, cls, fill, extra = '') => `<text x="${f(x)}" y="${f(y)}" class="${cls}" fill="${fill}" ${extra}>${content}</text>`;
const halo = (colour) => `stroke="${colour}" stroke-width="8" stroke-linejoin="round" paint-order="stroke"`;
const outline = tokens['border.outline'];
/** The star of a closing date: it grows, gains points and turns red as it gets closer. */
export const closing = (x, y, days, c) =>
  star(x, y, starSize(days), `fill="${isUrgent(days) ? c.urgent : c.text}"`, isUrgent(days) ? { waist: 0.12, minor: 0.42 } : { waist: 0.12 });

/** A straight Application Window: thick when it opens, a point when it closes. */
export const blade = (x1, x2, y, attrs) => `<path d="M${f(x1)} ${y - 17}L${f(x2)} ${y}L${f(x1 + 16)} ${y + 17}L${f(x1 + 9)} ${y + 2}Z" ${attrs}/>`;

const WIDTH = 1600, FIRST = -9, LAST = 95;

/** Timeline: 1600 × 860. */
export function timeline(mode, lang) {
  const c = surface(mode), t = words[lang], id = `hatch-line-${mode}`;
  const x = (days) => 120 + ((Math.max(days, FIRST) - FIRST) / (LAST - FIRST)) * 1400;
  const axis = 430, now = x(0);
  let out = `<defs>${hatch(id, c.text, c.bg)}</defs>`;
  out += `<path d="M0 ${axis - 9}H${now}L${WIDTH} ${axis}L${now} ${axis + 9}H0Z" fill="${c.text}"/>`;
  for (let d = 1; d < LAST; d++) {
    const week = d % 7 === 0, w = week ? 2 : 0.6;
    out += `<path d="M${f(x(d) - w)} ${axis - 5}L${f(x(d))} ${axis - (week ? 24 : 13)}L${f(x(d) + w)} ${axis - 5}Z" fill="${c.text}"/>`;
    if (d % 14 === 0) out += text(x(d), axis + 27, date(d, lang, false), 'meta', c.text, 'text-anchor="middle"');
  }
  for (const o of sample.opportunities) {
    const y = axis + o.lane, start = x(o.window ? o.window[0] : o.event), lean = Math.abs(o.lane) * 0.22;
    const closes = o.window?.[1], urgent = closes !== undefined && !o.applied && isUrgent(closes);
    const colour = urgent ? c.urgent : c.text;
    out += `<path d="M${f(start - lean - 5)} ${axis}L${f(start)} ${y}L${f(start - lean + 5)} ${axis}Z" fill="${colour}"/>`;
    let end = start;
    if (o.window) {
      const tip = x(closes), pending = o.window[0] > 0;
      const attrs = o.applied ? `fill="${c.bg}" stroke="${c.text}" stroke-width="${outline}"` : pending ? `fill="url(#${id})" stroke="${c.text}" stroke-width="${outline}"` : `fill="${colour}"`;
      out += blade(start, tip, y, attrs);
      if (o.applied) {
        out += check(tip + 21, y, c.text) + text(tip + 46, y - 5, o[lang], 'name', c.text) + text(tip + 46, y + 17, t.applied, 'meta', c.muted);
        end = tip + 350;
      } else if (urgent) {
        const size = closes <= 1 ? 98 : 74;
        out += text(tip + 14, y + size * 0.36, closes, 'black', c.urgent, `font-size="${size}"`);
        out += text(start, y - (closes <= 1 ? 46 : 32), o[lang], 'name', c.text) + text(start + 4, y + 58, t.closes(closes), 'meta', c.urgent);
        end = tip + 92;
      } else if (closes > 80) {
        out += text(start + 28, y - 24, o[lang], 'name', c.text) + text(tip, y + 36, `${t.closes(closes)} · ${t.days(closes)}`, 'meta', c.muted, 'text-anchor="end"');
      } else {
        const opens = pending ? `${t.opens(o.window[0])} · ` : '';
        out += text(tip + 14, y - 5, o[lang], 'name', c.text) + text(tip + 14, y + 17, `${opens}${t.closes(closes)} · ${t.days(closes)}`, 'meta', c.muted);
      }
    }
    if (o.event) {
      const ex = x(o.event);
      if (o.window) out += `<path d="M${f(end)} ${y}H${f(ex)}" stroke="${c.text}" stroke-width="${outline}"/>`;
      out += burst(ex, y, 36, c.text, c.bg);
      out += text(ex + 46, y - 5, o.window ? t.event : o[lang], 'name', c.text) + text(ex + 46, y + 17, o.window ? date(o.event, lang) : `${t.starts(o.event)} · ${t.days(o.event)}`, 'meta', c.muted);
    }
  }
  out += star(now, axis, 64, `fill="${c.text}" stroke="${c.bg}" stroke-width="4"`, { waist: 0.16, minor: 0.5 });
  const tag = t.today.length * 14 + 32;
  out += `<path d="M${now - tag / 2 + 4} ${axis + 50}h${tag}l-8 26h${-tag}Z" fill="${c.text}"/>` + text(now, axis + 69, t.today, 'black', c.bg, 'font-size="17" text-anchor="middle"');
  return out;
}

const PHI = (1 + Math.sqrt(5)) / 2;

/** Galaxy around (0, 0), night unless told otherwise. `reach` is the radius of the last day. */
export function galaxy(lang, { mode = 'night', reach = 560, labels = true } = {}) {
  const c = surface(mode), t = words[lang], id = `hatch-galaxy-${mode}`;
  const hole = reach * 0.17, first = hole * 1.4;
  const radius = (days) => first * (reach / first) ** (Math.log(1 + Math.max(days, 0)) / Math.log(LAST + 1));
  const angle = (r, arm) => arm * 90 + (Math.log(r / hole) / Math.log(PHI)) * 90;
  const place = (days, arm) => polar(0, 0, radius(days), angle(radius(days), arm));
  /** A blade that follows the curve, thick at the first radius and sharp at the second. */
  const curve = (from, to, arm, thick, attrs) => {
    const edge = [], back = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, r = from * (to / from) ** u, half = (thick * (1 - u)) / 2;
      edge.push(at(0, 0, r + half, angle(r, arm)));
      back.unshift(at(0, 0, r - half, angle(r, arm)));
    }
    return `<path d="M${edge.join('L')}L${back.join('L')}Z" ${attrs}/>`;
  };
  let out = `<defs>${hatch(id, c.text, c.bg)}</defs>`, names = '';
  const name = ([dx, dy, anchor], [x, y], title, detail, colour = c.muted) => {
    names += text(x + dx, y + dy, title, 'name', c.text, `${halo(c.bg)} text-anchor="${anchor}"`) + text(x + dx, y + dy + 21, detail, 'meta', colour, `${halo(c.bg)} text-anchor="${anchor}"`);
  };
  // Only what helps to read: three distances, and nothing else behind the Stars.
  for (const [days, where] of [[7, 42], [30, 35], [90, 100]]) {
    const r = radius(days), [lx, ly] = polar(0, 0, r, where);
    out += `<circle r="${f(r)}" fill="none" stroke="${c.line}"/>`;
    names += text(lx, ly + 5, t.days(days), 'meta', c.muted, `${halo(c.bg)} text-anchor="middle"`);
  }
  for (const o of sample.opportunities) {
    const [opens, closes] = o.window ?? [];
    if (o.window && !o.applied) {
      const p = place(closes, o.arm), urgent = isUrgent(closes);
      if (o.event) out += curve(radius(closes), radius(o.event), o.arm, 7, `fill="${c.text}"`);
      if (opens > 0) {
        out += curve(radius(opens), radius(closes), o.arm, 30, `fill="url(#${id})" stroke="${c.text}" stroke-width="${outline}"`);
        out += star(...place(opens, o.arm), 17, `fill="${c.bg}" stroke="${c.text}" stroke-width="${outline}"`, { waist: 0.25 });
      } else out += curve(hole * 0.9, radius(closes), o.arm, 34, `fill="${urgent ? c.urgent : c.text}"`);
      out += closing(...p, closes, c);
      name(o.label, p, o[lang], opens > 0 ? `${t.opens(opens)} · ${t.days(closes)}` : closes === 1 ? t.closes(1) : `${t.closes(closes)} · ${t.days(closes)}`, urgent ? c.urgent : c.muted);
    }
    if (o.event) {
      const p = place(o.event, o.arm);
      out += burst(...p, 31, c.text, c.bg);
      if (o.applied) out += check(p[0] + 38, p[1] - 28, c.text, 0.85);
      name(o.eventLabel, p, o.window && !o.applied ? `${t.event}: ${o[lang]}` : o[lang], o.applied ? `${t.applied} · ${t.days(o.event)}` : `${t.starts(o.event)} · ${t.days(o.event)}`);
    }
  }
  out += blackHole(hole, c);
  return out + (labels ? names : '');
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

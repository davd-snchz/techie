// The elements of the interface. `kit` binds them to one surface and one language.
import fs from 'node:fs';
import path from 'node:path';
import { blade, bladeStyle, eventSize } from '../lib/art.mjs';
import { burst, check, f, hatch, star } from '../lib/shapes.mjs';
import { BRAND } from '../lib/tokens.mjs';
import { LINE, lying, meadow, plant, speaking, spike, stemRows } from '../lib/spikes.mjs';
import { byTimeLeft, categories, eventDates, exact, facts, isAhead, lineCalendar, nextDay, sentence, situation } from '../lib/words.mjs';
import { icon } from './icons.mjs';

const colours = { bg: 'var(--bg)', text: 'var(--text)', muted: 'var(--muted)', line: 'var(--line)', urgent: 'var(--urgent)' };

export function kit({ mode = 'day', lang = 'en' } = {}) {
  const t = (en, es) => (lang === 'es' ? es : en);
  const inverse = mode === 'day' ? 'night' : 'day';
  const c = colours;

  /** `variant`: main, quiet, or nothing for the outlined one. `state` forces a state in a sheet. */
  const button = (label, { variant = '', state = '', glyph, only = false, attrs = '' } = {}) => {
    const loading = state === 'loading';
    return `<button type="button" class="btn ${variant} ${only ? 'only' : ''} ${state && `is-${state}`}" ${only ? `aria-label="${label}"` : ''} ${state === 'disabled' ? 'disabled' : ''} ${loading ? 'aria-busy="true"' : ''} ${attrs}>${loading ? icon('loading', 'spin') : glyph ? icon(glyph) : ''}${only ? '' : label}</button>`;
  };
  const main = (label, options) => button(label, { ...options, variant: 'main' });
  const only = (glyph, label, options) => button(label, { ...options, glyph, only: true });
  const vote = (n, on = false, state = '') =>
    `<button type="button" class="btn vote ${on ? 'on' : ''} ${state && `is-${state}`}" aria-pressed="${on}" aria-label="${t('Upvote', 'Votar')}" ${state === 'disabled' ? 'disabled' : ''}>${icon('vote')}<span>${n}</span></button>`;

  const field = (label, { value = '', hint = '', error = '', note = '', state = '', glyph, mono = false, long = false, limit } = {}) => {
    const attrs = `aria-label="${label}" placeholder="${hint}" ${state === 'disabled' ? 'disabled' : ''} ${error ? 'aria-invalid="true"' : ''}`;
    return `<div class="field ${error ? 'is-error' : ''} ${state && `is-${state}`}"><span class="label row far">${label}${limit ? `<span class="mono m">${value.length}/${limit}</span>` : ''}</span><span class="box ${mono ? 'mono' : ''}">${glyph ? icon(glyph) : ''}${long ? `<textarea rows="3" ${attrs}>${value}</textarea>` : `<input value="${value}" ${attrs}>`}</span>${error ? problem(error) : note ? `<span class="m" style="font-size:14px">${note}</span>` : ''}</div>`;
  };
  const problem = (text) => `<p class="error" role="alert">${icon('alert')}<span>${text}</span></p>`;
  const codes = (digits) => `<div class="codes">${Array.from({ length: 6 }, (_, i) => `<span class="${i === digits.length ? 'now' : ''}">${digits[i] ?? ''}</span>`).join('')}</div>`;

  const chips = (labels, on = [0]) => labels.map((l, i) => `<button type="button" class="chip ${on.includes(i) ? 'on' : ''}" aria-pressed="${on.includes(i)}">${l}</button>`).join('');
  const tabs = (labels, on = 0) => `<div class="tabs">${labels.map((l, i) => `<button type="button" class="tab ${i === on ? 'on' : ''}" aria-pressed="${i === on}">${l}</button>`).join('')}</div>`;
  const box = (label, on) => `<button type="button" class="check" role="checkbox" aria-checked="${on}"><span>${on ? icon('applied') : ''}</span>${label}</button>`;
  /** One of several, each with its icon. */
  const picks = (list, on) => `<div class="picks">${list.map(([glyph, label], i) => `<button type="button" class="chip ${i === on ? 'on' : ''}" aria-pressed="${i === on}">${icon(glyph)}${label}</button>`).join('')}</div>`;
  const toggle = (label, on) => `<button type="button" class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${label}"></button>`;
  /** What the person can change in the Galaxy. The first time: black, all, two minutes, with lines and with preview. */
  const galaxyOptions = ({ colour = 0, show = 0, minutes = 0, lines = true, preview = true } = {}) => {
    const option = (label, control) => `<div class="field"><span class="label">${label}</span>${control}</div>`;
    const turn = (label, on) => `<div class="row far" style="flex-wrap:nowrap"><span class="label">${label}</span>${toggle(label, on)}</div>`;
    return `${option(t('Colour', 'Color'), tabs([t('Black', 'Negro'), t('White', 'Blanco')], colour))}
      ${option(t('Show', 'Mostrar'), tabs([t('All', 'Todas'), t('Next 30', '30 próximas'), t('Next 8', '8 próximas')], show))}
      ${option(t('Minutes per turn', 'Minutos por vuelta'), tabs(['2', '4', '10'], minutes))}
      ${turn(t('Lines', 'Líneas'), lines)}${turn(t('Change the preview every 5 seconds', 'Cambiar la vista previa cada 5 segundos'), preview)}`;
  };
  const tag = (label, solid) => `<span class="tag ${solid ? 'solid' : ''}"><span>${label}</span></span>`;
  const state = (on) => tabs([t('Pending', 'Pendiente'), t('Applied', 'Solicitada'), t('Discarded', 'Descartada')], on);

  let drawings = 0;
  /** The drawing of an Opportunity on its own: the same blade or burst that it has in the Timeline. */
  const shape = (o, width = 150) => {
    const kind = situation(o), id = `hatch-ui-${mode}-${drawings++}`, y = 24;
    let out = '', end = 0;
    if (o.window) {
      const both = o.event && width >= 200, over = kind === 'passed';
      const left = o.window[1] - (over ? o.window[0] : Math.max(o.window[0], 0));
      end = 28 + Math.min(1, Math.log(1 + left) / Math.log(96)) * (width - (both ? 130 : 60));
      const style = kind === 'discarded' || kind === 'passed' ? `fill="none" stroke="${c.muted}"` : bladeStyle(kind, { ...c, bg: 'none' }, id);
      out += blade(2, end, y, style);
      if (kind === 'applied') out += check(end + 14, y, c.text, 0.8);
      if (kind === 'closing' && o.window[1] === 0) out += star(end + 26, y, 23, `fill="${c.urgent}"`, { waist: 0.12, minor: 0.42 });
      if (both) out += `<path d="M${f(end + (kind === 'applied' ? 32 : 8))} ${y}H${width - 40}" stroke="${over ? c.muted : c.text}" stroke-width="1.5"/>` + burst(width - 24, y, 20, over ? c.muted : c.text);
    } else if (o.event) {
      const r = Math.min(eventSize(o), 23), colour = kind === 'passed' ? c.muted : c.text;
      if (o.event[1] > o.event[0]) out += `<path d="M26 ${y - 8}L80 ${y}L26 ${y + 8}Z" fill="${colour}"/>`;
      out += burst(25, y, r, colour);
    }
    return `<svg width="${width}" height="48" viewBox="0 0 ${width} 48" aria-hidden="true"><defs>${hatch(id, c.text, 'none')}</defs>${out}</svg>`;
  };

  const urgent = (o) => situation(o) === 'closing';
  const when = (o) => `<p class="mono ${urgent(o) ? 'u' : 'm'}">${sentence(o, lang)}${['discarded', 'passed'].includes(situation(o)) || (urgent(o) && o.window[1] === 0) ? '' : ` · ${exact(o, lang)}`}</p>`;
  /** The number, always with its verb. */
  const count = (o, xl) => {
    const kind = situation(o), n = nextDay(o), applied = kind === 'applied' && !o.event, one = n === 1;
    const unit = t(one ? 'day' : 'days', one ? 'día' : 'días');
    const word = n <= 1 ? t(n ? 'tomorrow' : 'today', n ? 'mañana' : 'hoy') : '';
    const verb = { unopened: t('Opens', 'Abre'), closing: t('Closes', 'Cierra'), open: t('Closes', 'Cierra'), running: t('Ends', 'Termina'), applied: applied && t('Closes', 'Cierra') }[kind] || t('Starts', 'Empieza');
    const parts = word ? [verb, word, n ? '' : '23:59'] : verb === 'Closes' ? ['', n, 'days left'] : verb === 'Cierra' ? ['Quedan', n, unit] : [`${verb} ${t('in', 'en')}`, n, unit];
    return `<div class="count ${xl ? 'xl' : ''} ${word ? 'word' : ''} ${urgent(o) ? 'u' : ''}">${parts[0] ? `<span>${parts[0]}</span>` : ''}<b>${parts[1]}</b>${parts[2] ? `<span>${parts[2]}</span>` : ''}</div>`;
  };
  const small = (glyph, words) => `<span class="row m" style="gap:6px;font-size:14px">${icon(glyph)}${words}</span>`;
  const category = (o) => small(o.category, categories[o.category][lang]);
  const place = (o) => small(o.mode === 'online' ? 'online' : 'place', o.place ? o.place[lang] + (o.mode === 'both' ? t(' or online', ' o en línea') : '') : t('Online', 'En línea'));

  /** The Timeline, wide: only spikes, and the `selected` one with its tag. */
  const line = (items, selected, zoom = 30, width = 1280) => {
    const planted = plant(items.filter(isAhead).sort(byTimeLeft).map(facts), zoom), on = planted.find((i) => i.o.id === selected);
    if (on) on.long = LINE.full;
    return `<svg viewBox="0 0 ${width} ${LINE.height}">${meadow(planted, on, { zoom, calendar: lineCalendar(lang, 380), pattern: `hatch-line-${mode}-${drawings++}` })}</svg>`;
  };
  /** The Timeline on a phone: the line runs down the left edge and every spike leaves to the right. */
  const stem = (items, selected) => {
    const list = items.filter(isAhead).sort(byTimeLeft), say = Object.fromEntries(list.map((o) => [o.id, `${o[lang]}. ${sentence(o, lang)}`]));
    return `<ul class="stem">${stemRows(list.map(facts), lineCalendar(lang, 380), (o) => `<button type="button" aria-pressed="${o.id === selected}" aria-label="${say[o.id]}">${lying(o, o.id === selected, `hatch-stem-${mode}-${drawings++}`)}</button>`)}</ul>`;
  };
  /** One Opportunity in the Timeline: its spike at rest and, next to it, when it speaks. */
  const spikes = (o) => {
    const [rest, on] = [0, 0].map(() => plant([facts(o)], 6)[0]), pattern = `hatch-spike-${mode}-${drawings++}`;
    rest.base = 24; on.base = on.side < 0 ? 190 : 120; on.long = LINE.full;
    return `<svg viewBox="0 ${on.side < 0 ? 0 : LINE.axis - 12} 350 220" width="100%"><defs>${hatch(pattern, c.text, c.bg)}</defs>${spike(rest, false, pattern)}${speaking(on, 6, pattern)}<path d="M0 ${LINE.axis - 5}H350V${LINE.axis + 5}H0Z" fill="${c.text}"/></svg>`;
  };

  /** What is said about the one Opportunity that is selected, or in preview. It keeps its size when it changes. */
  const about = (o, label, actions = '') => `<div class="about">${count(o, true)}<div class="stack tight"><p class="m label">${label}</p><h2 class="h2">${o[lang]}</h2><p class="mono">${exact(o, lang)}${o.event && situation(o) !== 'event' ? ` · ${t('Event', 'Evento')}: ${eventDates(o.event, lang)}` : ''}</p><div class="row" style="gap:4px 16px">${category(o)}${place(o)}</div></div>${actions}</div>`;

  const logo = (height = 30) => fs.readFileSync(path.join(BRAND, `assets/lockup-${mode}.svg`), 'utf8').replace(/width="\d+" height="64"/, `height="${height}"`);
  const slab = (html, cls = '') => `<section class="slab ${inverse} ${cls}">${html}</section>`;
  const toast = (text, action) => `<div class="toast ${inverse}" role="status"><span>${text}</span>${action ? `<button type="button">${action}</button>` : ''}</div>`;
  const notice = (glyph, text, action = '') => `<div class="notice">${icon(glyph)}<p>${text}</p>${action}</div>`;

  return { mode, lang, t, inverse, c, f, icon, button, main, only, vote, field, problem, codes, chips, tabs, picks, box, toggle, galaxyOptions, tag, state, shape, when, count, place, category, small, line, stem, spikes, about, logo, slab, toast, notice, eventDates: (e) => eventDates(e, lang), exact: (o, options) => exact(o, lang, options) };
}

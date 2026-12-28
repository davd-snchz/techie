// How an Opportunity is said and dated, in both languages. It follows brand/voice.md.
import fs from 'node:fs';
import path from 'node:path';
import { isUrgent } from './tokens.mjs';

export const sample = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../sample.json'), 'utf8'));
export const byId = (id) => sample.opportunities.find((o) => o.id === id);
export const core = sample.opportunities.filter((o) => o.core);

const PARTS = {
  en: ['Sun Mon Tue Wed Thu Fri Sat', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'],
  es: ['dom lun mar mié jue vie sáb', 'ene feb mar abr may jun jul ago sep oct nov dic'],
};

const calendar = (days) => {
  const d = new Date(`${sample.today}T00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};

export function date(days, lang, { weekday = true, year = false } = {}) {
  const d = calendar(days);
  const [week, month] = PARTS[lang].map((names) => names.split(' '));
  return `${weekday ? week[d.getUTCDay()] + ' ' : ''}${d.getUTCDate()} ${month[d.getUTCMonth()]}${year ? ' ' + d.getUTCFullYear() : ''}`;
}

/** Days until the first of the month after `days`. */
export function nextMonth(days) {
  const d = calendar(days);
  return Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - calendar(0)) / 864e5);
}
export const monthName = (days, lang) => new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(calendar(days));

const plural = (n, one, many) => (n === 1 ? one : many);
export const days = (n, lang) => (lang === 'es' ? `${n} ${plural(n, 'día', 'días')}` : `${n} ${plural(n, 'day', 'days')}`);
export const today = { en: 'TODAY', es: 'HOY' };

/** What an Opportunity is doing right now. */
export function situation({ window, event, status, vague }) {
  if (vague) return 'vague';
  if (status === 'discarded') return 'discarded';
  const eventAhead = event && event[1] >= 0;
  if (status === 'applied') return eventAhead || window[1] >= 0 ? 'applied' : 'passed';
  if (window && window[1] >= 0) return window[0] > 0 ? 'unopened' : isUrgent(window[1]) ? 'closing' : 'open';
  if (eventAhead) return event[0] <= 0 ? 'running' : window ? 'closed' : 'event';
  return 'passed';
}

const SAY = {
  en: {
    closes: (n) => ['Closes today, 23:59', 'Closes tomorrow'][n] ?? `${n} days left`,
    opens: (n) => (n === 1 ? 'Opens tomorrow' : `Opens in ${n} days`),
    starts: (n) => (n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`),
    ends: (n) => `Happening now, ends ${['today', 'tomorrow'][n] ?? `in ${n} days`}`,
    applied: 'Applied', discarded: 'Discarded',
    closed: (d) => `Closed on ${d}`, windowClosed: (d) => `Applications closed on ${d}`, ended: (d) => `Ended on ${d}`,
  },
  es: {
    closes: (n) => ['Cierra hoy, 23:59', 'Cierra mañana'][n] ?? `Quedan ${n} días`,
    opens: (n) => (n === 1 ? 'Abre mañana' : `Abre en ${n} días`),
    starts: (n) => (n === 1 ? 'Empieza mañana' : `Empieza en ${n} días`),
    ends: (n) => `En curso, termina ${['hoy', 'mañana'][n] ?? `en ${n} días`}`,
    applied: 'Solicitada', discarded: 'Descartada',
    closed: (d) => `Cerró el ${d}`, windowClosed: (d) => `El plazo cerró el ${d}`, ended: (d) => `Terminó el ${d}`,
  },
};

/** The one line that says how long is left. A number never goes without its verb. */
export function sentence(o, lang) {
  const say = SAY[lang], short = (n) => date(n, lang, { weekday: false });
  switch (situation(o)) {
    case 'vague': return o.vague[lang];
    case 'discarded': return say.discarded;
    case 'applied': return o.event ? `${say.applied}. ${say.starts(o.event[0])}` : say.applied;
    case 'unopened': return say.opens(o.window[0]);
    case 'closing': case 'open': return say.closes(o.window[1]);
    case 'closed': return say.windowClosed(short(o.window[1]));
    case 'running': return say.ends(o.event[1]);
    case 'event': return say.starts(o.event[0]);
    default: return o.event ? say.ended(short(o.event[1])) : say.closed(short(o.window[1]));
  }
}

/** The day that `sentence` counts to. */
export function nextDay(o) {
  switch (situation(o)) {
    case 'vague': return Infinity;
    case 'unopened': return o.window[0];
    case 'closing': case 'open': case 'discarded': return o.window[1];
    case 'applied': return o.event ? o.event[0] : o.window[1];
    case 'running': return o.event[1];
    case 'closed': case 'event': return o.event[0];
    default: return (o.event ?? o.window)[1];
  }
}

/** The exact date behind `sentence`. */
export const exact = (o, lang, options) => (o.vague ? '' : date(nextDay(o), lang, options));

export const eventDates = ([from, to], lang) =>
  from === to ? date(from, lang) : `${date(from, lang, { weekday: false })} ${lang === 'es' ? 'a' : 'to'} ${date(to, lang, { weekday: false })}`;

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

/** What an Opportunity is doing right now. The rules of when it has passed are in GLOSSARY.md. */
export function situation({ window, event, status }) {
  if (status === 'discarded') return 'discarded';
  const last = event && (status === 'applied' || !window) ? event[1] : window[1];
  if (last < 0) return 'passed';
  if (status === 'applied') return event?.[0] <= 0 ? 'running' : 'applied';
  if (!window) return event[0] <= 0 ? 'running' : 'event';
  return window[0] > 0 ? 'unopened' : isUrgent(window[1]) ? 'closing' : 'open';
}
/** Whether it is drawn in the Timeline and the Galaxy. */
export const isAhead = (o) => !['passed', 'discarded'].includes(situation(o));

const near = { en: ['today', 'tomorrow'], es: ['hoy', 'mañana'] };
const inDays = (n, lang) => near[lang][n] ?? (lang === 'es' ? `en ${n} días` : `in ${n} days`);
const SAY = {
  en: { closes: (n) => ['Closes today, 23:59', 'Closes tomorrow'][n] ?? `${n} days left`, will: { open: 'Opens', close: 'Closes', start: 'Starts', end: 'ends' }, running: 'Under way', eventRunning: 'Event under way', applied: 'Applied', discarded: 'Discarded', closed: 'Closed on', ended: 'Ended on' },
  es: { closes: (n) => ['Cierra hoy, 23:59', 'Cierra mañana'][n] ?? `Quedan ${n} días`, will: { open: 'Abre', close: 'Cierra', start: 'Empieza', end: 'termina' }, running: 'En curso', eventRunning: 'Evento en curso', applied: 'Solicitada', discarded: 'Descartada', closed: 'Cerró el', ended: 'Terminó el' },
};

/** The one line that says how long is left. A number never goes without its verb. */
export function sentence(o, lang) {
  const say = SAY[lang], short = (n) => date(n, lang, { weekday: false }), will = (verb, n) => `${say.will[verb]} ${inDays(n, lang)}`;
  switch (situation(o)) {
    case 'discarded': return say.discarded;
    case 'applied': return `${say.applied}. ${o.event ? will('start', o.event[0]) : will('close', o.window[1])}`;
    case 'unopened': return will('open', o.window[0]);
    case 'closing': case 'open': return say.closes(o.window[1]) + (o.event?.[0] <= 0 ? `. ${say.eventRunning}` : '');
    case 'running': return `${say.running}, ${will('end', o.event[1])}`;
    case 'event': return will('start', o.event[0]);
    default: return o.event && (!o.window || o.status === 'applied') ? `${say.ended} ${short(o.event[1])}` : `${say.closed} ${short(o.window[1])}`;
  }
}

/** The day that `sentence` counts to. */
export function nextDay(o) {
  switch (situation(o)) {
    case 'unopened': return o.window[0];
    case 'closing': case 'open': case 'discarded': return (o.window ?? o.event)[1];
    case 'applied': return o.event ? o.event[0] : o.window[1];
    case 'running': return o.event[1];
    case 'event': return o.event[0];
    default: return (o.event ?? o.window)[1];
  }
}
/** From the least time left to the most. What is under way goes last: there is nothing left to be in time for. */
export const byTimeLeft = (a, b) => (situation(a) === 'running') - (situation(b) === 'running') || nextDay(a) - nextDay(b);

/** The exact date behind `sentence`. */
export const exact = (o, lang, options) => date(nextDay(o), lang, options);

/** The fixed list of Categories. */
export const categories = {
  scholarship: { en: 'Scholarship', es: 'Beca' }, internship: { en: 'Internship', es: 'Prácticas' }, job: { en: 'Job', es: 'Empleo' }, hackathon: { en: 'Hackathon', es: 'Hackathon' },
  course: { en: 'Course', es: 'Curso' }, talk: { en: 'Conference or talk', es: 'Congreso o charla' }, meetup: { en: 'Meetup', es: 'Encuentro' }, other: { en: 'Other', es: 'Otro' },
};

export const eventDates = ([from, to], lang) =>
  from === to ? date(from, lang) : `${date(from, lang, { weekday: false })} ${lang === 'es' ? 'a' : 'to'} ${date(to, lang, { weekday: false })}`;

/** What the drawings need to know of an Opportunity, as plain data. */
export const facts = (o) => ({ id: o.id, kind: situation(o), n: Math.max(0, nextDay(o)), window: o.window, event: o.event, status: o.status ?? 'pending' });

/** The words of the line, from today to the day `last`. */
export function lineCalendar(lang, last) {
  const month = (d) => ((name) => name[0].toUpperCase() + name.slice(1))(monthName(d, lang)), months = [];
  for (let d = nextMonth(0); d < last; d = nextMonth(d)) months.push([d, month(d)]);
  const say = lang === 'es' ? { week: 'Esta semana', running: 'En curso', nothing: 'Nada durante # semanas' } : { week: 'This week', running: 'Under way', nothing: 'Nothing for # weeks' };
  return { last, months, month: month(0), days: Array.from({ length: last + 1 }, (_, d) => date(d, lang, { weekday: false })), today: today[lang], ...say };
}

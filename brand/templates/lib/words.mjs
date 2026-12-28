// The few words that the drawings need, in both languages. They follow brand/voice.md.
import fs from 'node:fs';
import path from 'node:path';

export const sample = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../sample.json'), 'utf8'));

const PARTS = { en: ['Sun Mon Tue Wed Thu Fri Sat', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'], es: ['dom lun mar mié jue vie sáb', 'ene feb mar abr may jun jul ago sep oct nov dic'] };

export function date(days, lang, weekday = true) {
  const d = new Date(`${sample.today}T00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  const [week, month] = PARTS[lang].map((names) => names.split(' '));
  return `${weekday ? week[d.getUTCDay()] + ' ' : ''}${d.getUTCDate()} ${month[d.getUTCMonth()]}`;
}

export const words = {
  en: {
    today: 'TODAY', event: 'Event', applied: 'applied',
    closes: (d) => (d === 1 ? 'closes tomorrow' : `closes ${date(d, 'en')}`),
    opens: (d) => `opens ${date(d, 'en')}`,
    starts: (d) => `starts ${date(d, 'en')}`,
    days: (d) => (d === 1 ? '1 day' : `${d} days`),
  },
  es: {
    today: 'HOY', event: 'Evento', applied: 'solicitada',
    closes: (d) => (d === 1 ? 'cierra mañana' : `cierra ${date(d, 'es')}`),
    opens: (d) => `abre ${date(d, 'es')}`,
    starts: (d) => `empieza ${date(d, 'es')}`,
    days: (d) => (d === 1 ? '1 día' : `${d} días`),
  },
};

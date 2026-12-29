import type { Language } from './language';

/** The day a moment falls on in a time zone, as `2027-03-06`. */
export function calendarDay(moment: Date, timeZone: string): string {
  const { year, month, day } = dateParts('en-US', moment, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return `${year}-${month}-${day}`;
}

/** A calendar day in words: `Sat 6 Mar 2027`, `sáb 6 mar 2027`. */
export function dayInWords(calendarDay: string, language: Language): string {
  const { weekday, day, month, year } = dateParts(language, new Date(`${calendarDay}T00:00:00Z`), {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${weekday} ${day} ${month} ${year}`;
}

function dateParts(language: string, moment: Date, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat(language, options).formatToParts(moment);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

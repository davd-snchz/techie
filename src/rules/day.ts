import type { Language } from './language';

const aDay = 24 * 60 * 60 * 1000;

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

/** What the clocks of a time zone say at a moment, as `09:05`. */
export function clockTime(moment: Date, timeZone: string): string {
  const { hour, minute } = dateParts('en-US', moment, { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  return `${hour}:${minute}`;
}

/** The last minute of a day, which is when a date without a time is over. */
export const endOfDay = '23:59';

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

/** A calendar day with its weekday, where the year is known: `Sat 6 Mar`, `sáb 6 mar`. */
export function weekdayAndDay(calendarDay: string, language: Language): string {
  return dayInWords(calendarDay, language).split(' ').slice(0, 3).join(' ');
}

/** A calendar day where the whole date is written nearby: `6 Mar`, `6 mar`. */
export function shortDay(calendarDay: string, language: Language): string {
  const { day, month } = dateParts(language, new Date(`${calendarDay}T00:00:00Z`), { timeZone: 'UTC', day: 'numeric', month: 'short' });
  return `${day} ${month}`;
}

/** A calendar day to be heard, with nothing cut short: `Saturday 6 March 2027`, `sábado 6 marzo 2027`. */
export function fullDay(calendarDay: string, language: Language): string {
  const { weekday, day, month, year } = dateParts(language, new Date(`${calendarDay}T00:00:00Z`), {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return `${weekday} ${day} ${month} ${year}`;
}

/** A month such as `2027-03`: `March 2027`, `marzo 2027`. */
export function monthInWords(month: string, language: Language): string {
  const words = dateParts(language, new Date(`${month}-01T00:00:00Z`), { timeZone: 'UTC', month: 'long', year: 'numeric' });
  return `${words.month} ${words.year}`;
}

/** The days of the week, from Monday. */
export function weekdays(language: Language): { letter: string; name: string }[] {
  const aMonday = Date.parse('2024-01-01T00:00:00Z');
  return Array.from({ length: 7 }, (_, after) => {
    const inWords = (weekday: 'narrow' | 'long') => dateParts(language, new Date(aMonday + after * aDay), { timeZone: 'UTC', weekday }).weekday ?? '';
    return { letter: inWords('narrow'), name: inWords('long') };
  });
}

/** A month over what happens in it: `April`, or `April 2028` when it is not of the year of `today`. */
export function monthOver(month: string, today: string, language: Language): string {
  const words = monthInWords(month, language);
  return month.slice(0, 4) === today.slice(0, 4) ? words.split(' ')[0]! : words;
}

/** The day something was done, such as publishing: `26 Dec`, or `26 Dec 2026` when it is not of the year of `today`. */
export function dayOver(day: string, today: string, language: Language): string {
  const [words, year] = [shortDay(day, language), day.slice(0, 4)];
  return year === today.slice(0, 4) ? words : `${words} ${year}`;
}

function dateParts(language: string, moment: Date, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat(language, options).formatToParts(moment);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

/**
 * The moment a clock of a time zone says a time, on a day. When the clocks go back and it says it twice, the
 * second one: nobody is told they are late too early. When they skip it, as late as it would have been, but the end
 * of a day never falls on the next one.
 */
export function momentAt(calendarDay: string, time: string, timeZone: string): Date {
  const said = Date.parse(`${calendarDay}T${time}:00Z`);
  // A clock change is in between these two, if there is one.
  const possible = [said - aDay, said + aDay].map((near) => said - offset(near, timeZone));
  const exact = possible.filter((moment) => moment + offset(moment, timeZone) === said);
  if (exact.length === 0 && time === endOfDay) return new Date(Math.min(...possible));
  return new Date(Math.max(...(exact.length > 0 ? exact : possible)));
}

/** How many milliseconds are left of the day that a moment falls on, in a time zone. */
export function untilTomorrow(now: Date, timeZone: string): number {
  const aMinute = 60 * 1000;
  return momentAt(calendarDay(now, timeZone), endOfDay, timeZone).getTime() + aMinute - now.getTime();
}

/** How far ahead of UTC the clocks of a time zone are at a moment, in milliseconds. */
function offset(moment: number, timeZone: string): number {
  const { year, month, day, hour, minute, second } = dateParts('en-US', new Date(moment), {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const clock = Date.parse(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  return clock - Math.floor(moment / 1000) * 1000;
}

/** How many days of the calendar there are from one to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / aDay);
}

/** Whether it is a day that exists, as `2027-03-06`. A year such as 0027 is one that was not finished. */
export function isCalendarDay(written: string): boolean {
  if (!/^(19|2\d)\d\d-\d\d-\d\d$/.test(written)) return false;
  const day = new Date(`${written}T00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(written);
}

import { calendarDay, clockTime, daysBetween, endOfDay, isCalendarDay, momentAt } from './day.ts';
import type { DraftDate, ExactDate, TimedDate } from './opportunity.ts';
import { timeZone as knownZone } from './time-zone.ts';

export const hasTime = (date: ExactDate): date is TimedDate => 'time' in date;

/** Whether it is a time of a clock, as `09:05`. */
const isTime = (written: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(written);

export type DateProblem = 'not-a-date' | 'not-a-time' | 'not-a-time-zone';

/** Reads a date that a person, who is in a time zone, or their AI has written, or says everything wrong with it. */
export function readDate({ date, time, timeZone: written }: DraftDate, timeZone: string): ExactDate | DateProblem[] {
  const problems: DateProblem[] = isCalendarDay(date) ? [] : ['not-a-date'];
  if (time === undefined) return problems.length > 0 ? problems : { date };

  const zone = knownZone(written ?? timeZone);
  if (!isTime(time)) problems.push('not-a-time');
  if (!zone) return [...problems, 'not-a-time-zone'];
  return problems.length > 0 ? problems : { date, time, timeZone: zone };
}

/** What can be told of a date that is still being written. Until its time is finished, it is a day. */
export function dateSoFar(given: DraftDate | null | undefined, timeZone: string): ExactDate | null {
  if (!given || !isCalendarDay(given.date)) return null;
  const read = readDate(given, timeZone);
  return Array.isArray(read) ? { date: given.date } : read;
}

/** A date in the zone of a person. */
export type Converted = {
  /** The day it falls on for the person. */
  day: string;
  /** What their clocks say then, if the date has a time. */
  time: string | null;
  /** The date as it was written, if it has the time of another zone. */
  source: TimedDate | null;
};

/** When a date is over. Without a time, that depends on the zone of the person. */
export function momentOf(date: ExactDate, timeZone: string): Date {
  return hasTime(date) ? momentAt(date.date, date.time, date.timeZone) : momentAt(date.date, endOfDay, timeZone);
}

/** A date as the calendar and the clocks of a person say it. */
export function convert(date: ExactDate, timeZone: string): Converted {
  if (!hasTime(date)) return { day: date.date, time: null, source: null };
  const moment = momentOf(date, timeZone);
  // A zone can have two names.
  const source = knownZone(date.timeZone) === knownZone(timeZone) ? null : date;
  return { day: calendarDay(moment, timeZone), time: clockTime(moment, timeZone), source };
}

/**
 * Which of two dates comes first, as in `sort`. Two times are compared as moments. If either has none, it is any
 * hour of its day, so they are compared as days of the person, and on the same day none comes first.
 */
export function compareDates(one: ExactDate, other: ExactDate, timeZone: string): number {
  if (hasTime(one) && hasTime(other)) return momentOf(one, timeZone).getTime() - momentOf(other, timeZone).getTime();
  return daysBetween(convert(other, timeZone).day, convert(one, timeZone).day);
}

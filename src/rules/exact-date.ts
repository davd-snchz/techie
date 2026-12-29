import { calendarDay, clockTime, endOfDay, momentAt } from './day.ts';
import type { ExactDate, TimedDate } from './opportunity.ts';
import { timeZone as knownZone } from './time-zone.ts';

export const hasTime = (date: ExactDate): date is TimedDate => 'time' in date;

/** Whether it is a time of a clock, as `09:05`. */
export const isTime = (written: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(written);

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

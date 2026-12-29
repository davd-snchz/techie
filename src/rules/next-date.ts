import { calendarDay, clockTime, daysBetween, endOfDay, momentAt } from './day';
import { hasTime, type ExactDate, type OpportunityDates, type Status, type TimedDate } from './opportunity';
import { timeZone as knownZone } from './time-zone';

export type DateName = 'opens' | 'closes' | 'starts' | 'ends';

/** A date in the zone of a person. */
export type Converted = {
  /** The day it falls on for the person. */
  day: string;
  /** What their clocks say then, if the date has a time. */
  time: string | null;
  /** The date as it was written, if it has the time of another zone. */
  source: TimedDate | null;
};

/** A date of an Opportunity, as it is for one person at one moment. */
export type DateSeen = Converted & {
  name: DateName;
  /** When it is over. */
  moment: Date;
  /** In days of the calendar: 0 is today. */
  daysLeft: number;
  passed: boolean;
  /** The closing date of something pending, a week or less away. The only thing in Techie that is red. */
  urgent: boolean;
};

/** Where an Opportunity stands: `next` is its Next Date, and `last` the one that made it pass. */
export type Standing = { is: 'ahead'; next: DateSeen } | { is: 'passed'; last: DateSeen } | { is: 'discarded' };

type Dated = OpportunityDates & { status: Status };

const urgentDays = 7;

/** Every date of an Opportunity: opens, closes, starts and ends. */
export function datesOf(opportunity: Dated, now: Date, timeZone: string): DateSeen[] {
  return [...windowDates(opportunity, now, timeZone), ...eventDates(opportunity, now, timeZone)];
}

/**
 * What an Opportunity counts by. Something pending counts by its Application Window, if it has one, and
 * something applied to by its Event, if it has one.
 */
export function standing(opportunity: Dated, now: Date, timeZone: string): Standing {
  const { status, applicationWindow, event } = opportunity;
  if (status === 'discarded') return { is: 'discarded' };

  const byWindow = applicationWindow && (status === 'pending' || !event);
  const dates = byWindow
    ? windowDates(opportunity, now, timeZone)
    : [...eventDates(opportunity, now, timeZone), ...unwrittenEnd(opportunity, now, timeZone)];
  const last = dates.at(-1);
  if (!last) throw new Error('An Opportunity has at least one date');
  if (last.passed) return { is: 'passed', last };

  const next = dates.find((date) => !date.passed) ?? last;
  // On the one day that a window opens and closes, the closing is what there is to be in time for. An opening
  // without a time lasts that whole day, even if the closing has one and comes sooner.
  if (last.name === 'closes' && last.daysLeft === 0 && next.moment >= last.moment) return { is: 'ahead', next: last };
  return { is: 'ahead', next };
}

function windowDates({ status, applicationWindow }: Dated, now: Date, timeZone: string): DateSeen[] {
  if (!applicationWindow) return [];
  const closes = seen('closes', applicationWindow.closes, now, timeZone);
  const urgent = status === 'pending' && !closes.passed && closes.daysLeft <= urgentDays;
  return [...optional('opens', applicationWindow.opens, now, timeZone), { ...closes, urgent }];
}

function eventDates({ event }: Dated, now: Date, timeZone: string): DateSeen[] {
  if (!event) return [];
  return [seen('starts', event.starts, now, timeZone), ...optional('ends', event.ends, now, timeZone)];
}

/** An Event with no end lasts that one day, where it takes place. If it starts at an hour, then it is under way until the day ends. */
function unwrittenEnd({ event }: Dated, now: Date, timeZone: string): DateSeen[] {
  if (!event || event.ends || !hasTime(event.starts)) return [];
  return [seen('ends', { ...event.starts, time: endOfDay }, now, timeZone)];
}

const optional = (name: DateName, date: ExactDate | null, now: Date, timeZone: string) => (date ? [seen(name, date, now, timeZone)] : []);

function seen(name: DateName, date: ExactDate, now: Date, timeZone: string): DateSeen {
  const moment = momentOf(date, timeZone);
  const converted = convert(date, timeZone);
  return { ...converted, name, moment, daysLeft: daysBetween(calendarDay(now, timeZone), converted.day), passed: now >= moment, urgent: false };
}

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

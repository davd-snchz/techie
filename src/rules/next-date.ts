import { calendarDay, daysBetween, momentAt } from './day';
import type { ExactDate, OpportunityDates, Status } from './opportunity';

export type DateName = 'opens' | 'closes' | 'starts' | 'ends';

/** A date of an Opportunity, as it is for one person at one moment. */
export type DateSeen = {
  name: DateName;
  /** When it is over. */
  moment: Date;
  /** The day it falls on for the person. */
  day: string;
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
  const dates = (byWindow ? windowDates : eventDates)(opportunity, now, timeZone);
  const last = dates.at(-1);
  if (!last) throw new Error('An Opportunity has at least one date');

  const next = dates.find((date) => !date.passed);
  if (!next) return { is: 'passed', last };
  // On the one day that a window opens and closes, the closing is what there is to be in time for.
  if (last.name === 'closes' && next.daysLeft === 0 && next.moment.getTime() === last.moment.getTime()) return { is: 'ahead', next: last };
  return { is: 'ahead', next };
}

/** Whether something in its Event is still to come: its start or its end. */
export function eventAhead(opportunity: OpportunityDates, now: Date, timeZone: string): boolean {
  return eventDates(opportunity, now, timeZone).some((date) => !date.passed);
}

/** Whether to ask "Did you apply?": the Application Window has closed, but applying would bring its Event back. */
export function asksIfApplied(opportunity: Dated, now: Date, timeZone: string): boolean {
  if (opportunity.status !== 'pending') return false;
  return standing(opportunity, now, timeZone).is === 'passed' && eventAhead(opportunity, now, timeZone);
}

function windowDates({ status, applicationWindow }: Dated, now: Date, timeZone: string): DateSeen[] {
  if (!applicationWindow) return [];
  const closes = seen('closes', applicationWindow.closes, now, timeZone);
  const urgent = status === 'pending' && !closes.passed && closes.daysLeft <= urgentDays;
  return [...optional('opens', applicationWindow.opens, now, timeZone), { ...closes, urgent }];
}

function eventDates({ event }: OpportunityDates, now: Date, timeZone: string): DateSeen[] {
  if (!event) return [];
  return [seen('starts', event.starts, now, timeZone), ...optional('ends', event.ends, now, timeZone)];
}

const optional = (name: DateName, date: ExactDate | null, now: Date, timeZone: string) => (date ? [seen(name, date, now, timeZone)] : []);

function seen(name: DateName, { date }: ExactDate, now: Date, timeZone: string): DateSeen {
  const moment = momentAt(date, '23:59', timeZone);
  const day = calendarDay(moment, timeZone);
  return { name, moment, day, daysLeft: daysBetween(calendarDay(now, timeZone), day), passed: now >= moment, urgent: false };
}

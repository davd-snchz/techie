import { calendarDay, daysBetween, endOfDay } from './day';
import { convert, dateSoFar, hasTime, momentOf, type Converted } from './exact-date';
import type { DraftDate, ExactDate, OpportunityDates, OpportunityDraft, Status } from './opportunity';

/** In the order in which they come. */
export const dateNames = ['opens', 'closes', 'starts', 'ends'] as const;
export type DateName = (typeof dateNames)[number];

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
type HalfWritten = Pick<OpportunityDraft, 'applicationWindow' | 'event'> & { status: Status };
/** With any of its dates missing. */
type HalfDated = {
  status: Status;
  applicationWindow: { opens: ExactDate | null; closes: ExactDate | null } | null;
  event: { starts: ExactDate | null; ends: ExactDate | null } | null;
};

/** Whether a date is in its last week, when its shape is larger and a closing date may be urgent. */
export const inLastWeek = (daysLeft: number) => daysLeft <= 7;

/** Every date of an Opportunity: opens, closes, starts and ends. */
export function datesOf(opportunity: Dated, now: Date, timeZone: string): DateSeen[] {
  return [...windowDates(opportunity, now, timeZone), ...eventDates(opportunity, now, timeZone)];
}

/** The dates that are already right in something half written, where any of them may be missing. */
export function datesWritten({ status, applicationWindow, event }: HalfWritten, now: Date, timeZone: string): DateSeen[] {
  const right = (given: DraftDate | null) => dateSoFar(given, timeZone);
  const written: HalfDated = {
    status,
    applicationWindow: applicationWindow && { opens: right(applicationWindow.opens), closes: right(applicationWindow.closes) },
    event: event && { starts: right(event.starts), ends: right(event.ends) },
  };
  return [...windowDates(written, now, timeZone), ...eventDates(written, now, timeZone)];
}

/**
 * What an Opportunity counts by. Something pending counts by its Application Window, if it has one, and
 * something applied to by its Event, if it has one.
 */
export function standing(opportunity: Dated, now: Date, timeZone: string): Standing {
  if (opportunity.status === 'discarded') return { is: 'discarded' };

  const dates = countedDates(opportunity, now, timeZone);
  const last = lastOf(dates);
  if (last.passed) return { is: 'passed', last };

  const next = dates.find((date) => !date.passed) ?? last;
  // On the one day that a window opens and closes, the closing is what there is to be in time for. An opening
  // without a time lasts that whole day, even if the closing has one and comes sooner.
  if (last.name === 'closes' && last.daysLeft === 0 && next.moment >= last.moment) return { is: 'ahead', next: last };
  return { is: 'ahead', next };
}

/** When an Opportunity passes, or passed, if nobody changes it. What is discarded never does. */
export function passesAt(opportunity: Dated, now: Date, timeZone: string): Date | null {
  return opportunity.status === 'discarded' ? null : lastOf(countedDates(opportunity, now, timeZone)).moment;
}

function countedDates(opportunity: Dated, now: Date, timeZone: string): DateSeen[] {
  const { status, applicationWindow, event } = opportunity;
  const byWindow = applicationWindow && (status === 'pending' || !event);
  return (byWindow ? windowDates : eventSpan)(opportunity, now, timeZone);
}

function lastOf(dates: DateSeen[]): DateSeen {
  const last = dates.at(-1);
  if (!last) throw new Error('An Opportunity has at least one date');
  return last;
}

/** Whether its Event is not over yet. */
export function eventAhead(opportunity: OpportunityDates, now: Date, timeZone: string): boolean {
  const last = eventSpan(opportunity, now, timeZone).at(-1);
  return !!last && !last.passed;
}

/** Whether to ask "Did you apply?": the Application Window has closed, but applying would bring its Event back. */
export function asksIfApplied(opportunity: Dated, now: Date, timeZone: string): boolean {
  if (opportunity.status !== 'pending') return false;
  return standing(opportunity, now, timeZone).is === 'passed' && eventAhead(opportunity, now, timeZone);
}

function windowDates({ status, applicationWindow }: HalfDated, now: Date, timeZone: string): DateSeen[] {
  if (!applicationWindow) return [];
  const closes = optional('closes', applicationWindow.closes, now, timeZone).map((date) => ({
    ...date,
    urgent: status === 'pending' && !date.passed && inLastWeek(date.daysLeft),
  }));
  return [...optional('opens', applicationWindow.opens, now, timeZone), ...closes];
}

function eventDates({ event }: Pick<HalfDated, 'event'>, now: Date, timeZone: string): DateSeen[] {
  if (!event) return [];
  return [...optional('starts', event.starts, now, timeZone), ...optional('ends', event.ends, now, timeZone)];
}

/**
 * What an Event counts by. With no end it lasts that one day, where it takes place: if it starts at an hour, it
 * is under way from then until the day ends, even though nobody wrote it.
 */
function eventSpan(opportunity: OpportunityDates, now: Date, timeZone: string): DateSeen[] {
  const { event } = opportunity;
  const dates = eventDates(opportunity, now, timeZone);
  if (!event || event.ends || !hasTime(event.starts)) return dates;
  // The clocks may skip the hour when it starts, and then it starts the next day.
  const date = calendarDay(momentOf(event.starts, timeZone), event.starts.timeZone);
  return [...dates, seen('ends', { ...event.starts, date, time: endOfDay }, now, timeZone)];
}

const optional = (name: DateName, date: ExactDate | null, now: Date, timeZone: string) => (date ? [seen(name, date, now, timeZone)] : []);

function seen(name: DateName, date: ExactDate, now: Date, timeZone: string): DateSeen {
  const moment = momentOf(date, timeZone);
  const converted = convert(date, timeZone);
  return { ...converted, name, moment, daysLeft: daysBetween(calendarDay(now, timeZone), converted.day), passed: now >= moment, urgent: false };
}

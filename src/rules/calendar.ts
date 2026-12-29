import { standing, type DateSeen } from './next-date';
import type { OpportunityDates, Status } from './opportunity';

/** What there is on a day. `urgent` always comes with `closes`. */
export type Mark = 'window' | 'opens' | 'closes' | 'urgent' | 'event' | 'starts' | 'ends';

/** What the calendar draws on a day, given the dates of an Opportunity. */
export function marksOn(day: string, dates: DateSeen[], today: string): Mark[] {
  const dayOf = (name: DateSeen['name']) => dates.find((date) => date.name === name)?.day;
  const [opens, closes, starts, ends] = [dayOf('opens'), dayOf('closes'), dayOf('starts'), dayOf('ends')];
  // Without an opening date it is known to be open now, but not since when.
  const openSince = opens ?? (closes && closes > today ? today : closes);

  const marks: [Mark, boolean][] = [
    ['window', day === opens || day === closes || within(day, openSince, closes)],
    ['opens', day === opens],
    ['closes', day === closes],
    ['urgent', dates.some((date) => date.urgent && date.day === day)],
    ['event', day === starts || day === ends || within(day, starts, ends)],
    ['starts', day === starts],
    ['ends', day === ends],
  ];
  return marks.filter(([, there]) => there).map(([mark]) => mark);
}

const within = (day: string, from: string | undefined, to: string | undefined) => !!from && !!to && from <= day && day <= to;

/** The month, such as `2027-03`, that the calendar of an Opportunity opens on. */
export function monthToOpen(opportunity: OpportunityDates & { status: Status }, now: Date, timeZone: string): string {
  const { status } = opportunity;
  // Something discarded has no Next Date, but its dates are still read.
  const found = standing({ ...opportunity, status: status === 'discarded' ? 'pending' : status }, now, timeZone);
  if (found.is === 'discarded') throw new Error('Something pending or applied always stands somewhere');
  return monthOf((found.is === 'ahead' ? found.next : found.last).day);
}

export const monthOf = (day: string) => day.slice(0, 7);

/** The days of a month in weeks that start on Monday. `null` is a gap before the first or after the last. */
export function weeksOf(month: string): (string | null)[][] {
  const gaps = (utc(`${month}-01`).getUTCDay() + 6) % 7;
  const days = Array.from({ length: lengthOf(month) }, (_, before) => dayLater(`${month}-01`, before));
  const weeks = Math.ceil((gaps + days.length) / 7);
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (_, weekday) => days[week * 7 + weekday - gaps] ?? null));
}

export function dayLater(day: string, days: number): string {
  const moved = utc(day);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

export function monthLater(month: string, months: number): string {
  const moved = utc(`${month}-01`);
  moved.setUTCMonth(moved.getUTCMonth() + months);
  return monthOf(moved.toISOString());
}

/** The same day some months later, or the last one of that month if it is shorter. */
export function sameDayLater(day: string, months: number): string {
  const month = monthLater(monthOf(day), months);
  return `${month}-${String(Math.min(Number(day.slice(8)), lengthOf(month))).padStart(2, '0')}`;
}

/** How many days a month has. */
const lengthOf = (month: string) => Number(dayLater(`${monthLater(month, 1)}-01`, -1).slice(8));

const utc = (day: string) => new Date(`${day}T00:00Z`);

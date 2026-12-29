import { sameDayLater } from './calendar';
import { calendarDay } from './day';
import { datesWritten, type DateName, type DateSeen } from './next-date';
import type { OpportunityDraft, Status } from './opportunity';
import { possibleDuplicate, type Comparable } from './possible-duplicate';

/** Something that looks odd, and may be right. It never prevents saving. */
export type Warning =
  /** `moved` is the day of each date to change, so that this one is ahead again. */
  | { field: DateName; code: 'date-passed'; moved: Partial<Record<DateName, string>> }
  | { field: 'closes'; code: 'closes-after-start' }
  | { field: DateName; code: 'far-away' }
  /** `field` is what both have the same. */
  | { field: 'link' | 'title'; code: 'possible-duplicate'; other: Comparable };

type Given = {
  /** What the person already has, if this is going to enter their Timeline. Without it no duplicate is looked for. */
  others?: Comparable[];
  now: Date;
  timeZone: string;
};
type Draft = OpportunityDraft & { status?: Status };

const farAwayMonths = 18;

/** All that looks odd in what a person or their AI has written so far, even if it is not finished. */
export function warningsAbout(draft: Draft, { others = [], now, timeZone }: Given): Warning[] {
  const dates = seen(draft, now, timeZone);
  const { opens, closes, starts, ends } = dates;
  const warnings: Warning[] = [];

  // Once applied, a window that has closed is what is expected.
  if (closes?.passed && draft.status !== 'applied') warnings.push(passed(draft, now, timeZone, closes, opens));
  const over = ends ?? starts;
  if (over?.passed) warnings.push(passed(draft, now, timeZone, over, ends && starts));

  if (closes && starts && closes.day > starts.day) warnings.push({ field: 'closes', code: 'closes-after-start' });

  const near = sameDayLater(calendarDay(now, timeZone), farAwayMonths);
  for (const part of [[opens, closes], [starts, ends]]) {
    const far = part.find((date) => date && date.day > near);
    if (far) warnings.push({ field: far.name, code: 'far-away' });
  }

  const twin = possibleDuplicate(draft, others, timeZone);
  if (twin) warnings.push({ field: twin.same, code: 'possible-duplicate', other: twin.other });
  return warnings;
}

/** Moves the last date of a part, and the first one with it, by the years it takes to be ahead. */
function passed(draft: Draft, now: Date, timeZone: string, last: DateSeen, first: DateSeen | undefined): Warning {
  const names = first && first.moment <= last.moment ? [first.name, last.name] : [last.name];
  const yearOf = (day: string) => Number(day.slice(0, 4));
  let years = Math.max(1, yearOf(calendarDay(now, timeZone)) - yearOf(last.day));
  while (seen(later(draft, [last.name], years), now, timeZone)[last.name]?.passed) years += 1;
  const { applicationWindow, event } = later(draft, names, years);
  const written = { ...applicationWindow, ...event };
  return { field: last.name, code: 'date-passed', moved: Object.fromEntries(names.map((name) => [name, written[name]?.date])) };
}

/** The draft with some of its dates some years later. Their time and their zone stay. */
function later<Dated extends Draft>(draft: Dated, names: DateName[], years: number): Dated {
  const move = <Part extends object>(part: Part | null) =>
    part &&
    (Object.fromEntries(
      Object.entries(part).map(([name, date]) => [name, date && names.includes(name as DateName) ? { ...date, date: sameDayLater(date.date, 12 * years) } : date]),
    ) as Part);
  return { ...draft, applicationWindow: move(draft.applicationWindow), event: move(draft.event) };
}

function seen({ status = 'pending', applicationWindow, event }: Draft, now: Date, timeZone: string): Partial<Record<DateName, DateSeen>> {
  return Object.fromEntries(datesWritten({ status, applicationWindow, event }, now, timeZone).map((date) => [date.name, date]));
}

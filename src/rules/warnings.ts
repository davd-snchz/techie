import { sameDayLater } from './calendar';
import { calendarDay } from './day';
import { compareDates, convert, dateSoFar, momentOf } from './exact-date';
import { eventAhead, type DateName } from './next-date';
import type { ExactDate, OpportunityDraft, Status } from './opportunity';
import { possibleDuplicate, type Comparable } from './possible-duplicate';

/** Something that looks odd, and may be right. It never prevents saving. */
export type Warning =
  /** `moved` is the day of each date to change, as it is written, so that this one is ahead again. */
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

type Written = { name: DateName; date: ExactDate };

const farAwayMonths = 18;

/** All that looks odd in what a person or their AI has written so far, even if it is not finished. */
export function warningsAbout(draft: OpportunityDraft & { status?: Status }, { others = [], now, timeZone }: Given): Warning[] {
  const { applicationWindow, event, status } = draft;
  const read = (name: DateName, given: Parameters<typeof dateSoFar>[0]): Written | null => {
    const date = dateSoFar(given, timeZone);
    return date && { name, date };
  };
  const [opens, closes] = [read('opens', applicationWindow?.opens), read('closes', applicationWindow?.closes)];
  const [starts, ends] = [read('starts', event?.starts), read('ends', event?.ends)];
  const warnings: Warning[] = [];

  const isOver = ({ date }: Written) => now >= momentOf(date, timeZone);
  // With no end, it lasts that one day, whatever its time.
  const dayIsOver = ({ date }: Written) => !eventAhead({ applicationWindow: null, event: { starts: date, ends: null } }, now, timeZone);
  const sayIfPassed = (first: Written | null, last: Written | null, over: (written: Written) => boolean) => {
    if (last && over(last)) warnings.push({ field: last.name, code: 'date-passed', moved: movedAhead(first, last, over, now, timeZone) });
  };
  const eventIsAhead = ends ? !isOver(ends) : !!starts && !dayIsOver(starts);
  // Once applied, a window that has closed is what is expected while its Event is ahead. Without one, the year may be wrong.
  if (status !== 'applied' || !eventIsAhead) sayIfPassed(opens, closes, isOver);
  if (ends) sayIfPassed(starts, ends, isOver);
  else sayIfPassed(null, starts, dayIsOver);

  if (closes && starts && compareDates(closes.date, starts.date, timeZone) > 0) warnings.push({ field: 'closes', code: 'closes-after-start' });

  const near = sameDayLater(calendarDay(now, timeZone), farAwayMonths);
  for (const part of [[opens, closes], [starts, ends]]) {
    const far = part.find((written) => written && convert(written.date, timeZone).day > near);
    if (far) warnings.push({ field: far.name, code: 'far-away' });
  }

  const twin = possibleDuplicate(draft, others, timeZone);
  if (twin) warnings.push({ field: twin.same, code: 'possible-duplicate', other: twin.other });
  return warnings;
}

/** Moves the last date of a part by the years it takes to be ahead, and the first one with it if they are in order. */
function movedAhead(first: Written | null, last: Written, over: (written: Written) => boolean, now: Date, timeZone: string) {
  const later = ({ name, date }: Written, years: number) => ({ name, date: { ...date, date: sameDayLater(date.date, 12 * years) } });
  const yearOf = (day: string) => Number(day.slice(0, 4));
  let years = Math.max(1, yearOf(calendarDay(now, timeZone)) - yearOf(last.date.date));
  while (over(later(last, years))) years += 1;

  const together = first && compareDates(first.date, last.date, timeZone) <= 0 ? [first, last] : [last];
  return Object.fromEntries(together.map((written) => [written.name, later(written, years).date.date]));
}

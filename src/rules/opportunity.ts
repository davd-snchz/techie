import { momentAt } from './day.ts';
import { hasTime, momentOf, readDate, type DateProblem } from './exact-date.ts';

export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];
export const isStatus = (value: unknown): value is Status => statuses.some((status) => status === value);

export const titleLength = 120;

/** A calendar day, such as `2027-03-06`, that ends at 23:59 in the zone of the person. */
export type WholeDay = { date: string };

/** A moment, as the clocks of a time zone say it: `14:00` on a day in `America/New_York`. */
export type TimedDate = { date: string; time: string; timeZone: string };

export type ExactDate = WholeDay | TimedDate;

export type OpportunityDates = {
  applicationWindow: { opens: ExactDate | null; closes: ExactDate } | null;
  event: { starts: ExactDate; ends: ExactDate | null } | null;
};

/** What a person writes to describe an Opportunity, once it is right. */
export type OpportunityContent = OpportunityDates & { title: string };

/** A date as it arrives. A time with no zone is in that of the person, and a zone with no time says nothing. */
export type DraftDate = { date: string; time?: string; timeZone?: string };

/** The same as it arrives, with anything missing or wrong. */
export type OpportunityDraft = {
  title: string;
  applicationWindow: { opens: DraftDate | null; closes: DraftDate | null } | null;
  event: { starts: DraftDate | null; ends: DraftDate | null } | null;
};

/** What prevents saving. `dates` is for the lack of any. */
export type Problem = {
  field: 'title' | 'dates' | 'opens' | 'closes' | 'starts' | 'ends';
  code:
    | 'title-missing'
    | 'title-too-long'
    | 'dates-missing'
    | DateProblem
    | 'closing-missing'
    | 'closes-before-opening'
    | 'start-missing'
    | 'ends-before-starting';
};

export type ReadOpportunity = { is: 'right'; opportunity: OpportunityContent } | { is: 'wrong'; problems: Problem[] };

/** Reads what a person, who is in a time zone, or their AI has written. If it cannot be saved, says every reason at once. */
export function readOpportunity(draft: OpportunityDraft, timeZone: string): ReadOpportunity {
  const problems: Problem[] = [];
  const say = (field: Problem['field'], code: Problem['code']) => void problems.push({ field, code });

  const title = draft.title.normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  if (!canBeSeen(title)) say('title', 'title-missing');
  else if (Array.from(title).length > titleLength) say('title', 'title-too-long');

  const { applicationWindow, event } = draft;
  if (!applicationWindow && !event) say('dates', 'dates-missing');

  const read = (field: Problem['field'], given: DraftDate | null | undefined, missing?: Problem['code']): ExactDate | null => {
    if (!given) {
      if (missing) say(field, missing);
      return null;
    }
    const date = readDate(given, timeZone);
    if (!Array.isArray(date)) return date;
    for (const problem of date) say(field, problem);
    return null;
  };

  const opens = read('opens', applicationWindow?.opens);
  const closes = read('closes', applicationWindow?.closes, applicationWindow ? 'closing-missing' : undefined);
  if (backwards(opens, closes, timeZone)) say('closes', 'closes-before-opening');
  const starts = read('starts', event?.starts, event ? 'start-missing' : undefined);
  const ends = read('ends', event?.ends);
  if (backwards(starts, ends, timeZone)) say('ends', 'ends-before-starting');

  if (problems.length > 0) return { is: 'wrong', problems };
  // With no problems, each part that was given has its required date.
  return {
    is: 'right',
    opportunity: { title, applicationWindow: closes && { opens, closes }, event: starts && { starts, ends } },
  };
}

/** Whether two dates are in the wrong order, wherever in their day they are if they have no time. */
function backwards(first: ExactDate | null, last: ExactDate | null, timeZone: string): boolean {
  if (!first || !last) return false;
  const begins = hasTime(first) ? momentOf(first, timeZone) : momentAt(first.date, '00:00', timeZone);
  return begins > momentOf(last, timeZone);
}

/** Whether there is anything in it besides blanks and marks that nobody can see. */
const canBeSeen = (written: string) => /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u.test(written);

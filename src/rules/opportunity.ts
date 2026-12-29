import { isCalendarDay, momentAt } from './day.ts';
import { hasTime, isTime, momentOf } from './exact-date.ts';
import { timeZone as knownZone } from './time-zone.ts';

export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];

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
    | 'not-a-date'
    | 'not-a-time'
    | 'not-a-time-zone'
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

  const readDate = (field: Problem['field'], given: DraftDate | null | undefined, missing?: Problem['code']): ExactDate | null => {
    if (!given) {
      if (missing) say(field, missing);
      return null;
    }
    const { date, time, timeZone: zone = timeZone } = given;
    const isDay = isCalendarDay(date);
    if (!isDay) say(field, 'not-a-date');
    if (time === undefined) return isDay ? { date } : null;

    const known = knownZone(zone);
    if (!isTime(time)) say(field, 'not-a-time');
    if (!known) say(field, 'not-a-time-zone');
    return isDay && isTime(time) && known ? { date, time, timeZone: known } : null;
  };

  const opens = readDate('opens', applicationWindow?.opens);
  const closes = readDate('closes', applicationWindow?.closes, applicationWindow ? 'closing-missing' : undefined);
  if (backwards(opens, closes, timeZone)) say('closes', 'closes-before-opening');
  const starts = readDate('starts', event?.starts, event ? 'start-missing' : undefined);
  const ends = readDate('ends', event?.ends);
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

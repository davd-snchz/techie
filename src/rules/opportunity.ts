import { isCalendarDay } from './day.ts';

export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];

export const titleLength = 120;

/** A calendar day, such as `2027-03-06`, that ends at 23:59 in the zone of the person. */
export type WholeDay = { date: string };

/** A moment, as the clocks of a time zone say it: `14:00` on a day in `America/New_York`. */
export type TimedDate = { date: string; time: string; timeZone: string };

export type ExactDate = WholeDay | TimedDate;

export const hasTime = (date: ExactDate): date is TimedDate => 'time' in date;

export type OpportunityDates = {
  applicationWindow: { opens: ExactDate | null; closes: ExactDate } | null;
  event: { starts: ExactDate; ends: ExactDate | null } | null;
};

/** What a person writes to describe an Opportunity, once it is right. */
export type OpportunityContent = OpportunityDates & { title: string };

/** The same as it arrives, with anything missing or wrong. */
export type OpportunityDraft = {
  title: string;
  applicationWindow: { opens: ExactDate | null; closes: ExactDate | null } | null;
  event: { starts: ExactDate | null; ends: ExactDate | null } | null;
};

/** What prevents saving. `dates` is for the lack of any. */
export type Problem = {
  field: 'title' | 'dates' | 'opens' | 'closes' | 'starts' | 'ends';
  code:
    | 'title-missing'
    | 'title-too-long'
    | 'dates-missing'
    | 'not-a-date'
    | 'closing-missing'
    | 'closes-before-opening'
    | 'start-missing'
    | 'ends-before-starting';
};

export type ReadOpportunity = { is: 'right'; opportunity: OpportunityContent } | { is: 'wrong'; problems: Problem[] };

/** Reads what a person or their AI has written. If it cannot be saved, says every reason at once. */
export function readOpportunity(draft: OpportunityDraft): ReadOpportunity {
  const problems: Problem[] = [];
  const say = (field: Problem['field'], code: Problem['code']) => void problems.push({ field, code });

  const title = draft.title.normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  if (!canBeSeen(title)) say('title', 'title-missing');
  else if (Array.from(title).length > titleLength) say('title', 'title-too-long');

  const { applicationWindow, event } = draft;
  if (!applicationWindow && !event) say('dates', 'dates-missing');

  const checkDate = (field: Problem['field'], given: ExactDate | null, missing?: Problem['code']) => {
    if (given && !isCalendarDay(given.date)) say(field, 'not-a-date');
    if (!given && missing) say(field, missing);
  };
  if (applicationWindow) {
    checkDate('opens', applicationWindow.opens);
    checkDate('closes', applicationWindow.closes, 'closing-missing');
    if (backwards(applicationWindow.opens, applicationWindow.closes)) say('closes', 'closes-before-opening');
  }
  if (event) {
    checkDate('starts', event.starts, 'start-missing');
    checkDate('ends', event.ends);
    if (backwards(event.starts, event.ends)) say('ends', 'ends-before-starting');
  }

  if (problems.length > 0) return { is: 'wrong', problems };
  // With no problems, the required dates are there.
  const dates = { applicationWindow, event } as OpportunityDates;
  return { is: 'right', opportunity: { title, ...dates } };
}

function backwards(first: ExactDate | null, last: ExactDate | null): boolean {
  return !!first && !!last && isCalendarDay(first.date) && isCalendarDay(last.date) && first.date > last.date;
}

/** Whether there is anything in it besides blanks and marks that nobody can see. */
const canBeSeen = (written: string) => /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u.test(written);

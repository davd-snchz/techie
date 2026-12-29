import { isCalendarDay } from './day.ts';

export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];
export const isStatus = (value: unknown): value is Status => statuses.some((status) => status === value);

export const categories = ['scholarship', 'internship', 'job', 'hackathon', 'course', 'talk', 'meetup', 'other'] as const;
export type Category = (typeof categories)[number];

export const modes = ['in-person', 'online', 'both'] as const;
export type Mode = (typeof modes)[number];

export const titleLength = 120;
export const descriptionLength = 2000;

/** A calendar day, such as `2027-03-06`. Without a time, it ends at 23:59 in the zone of the person. */
export type ExactDate = { date: string };

export type OpportunityDates = {
  applicationWindow: { opens: ExactDate | null; closes: ExactDate } | null;
  event: { starts: ExactDate; ends: ExactDate | null } | null;
};

/** What an Opportunity may say besides its title and its dates. */
export type OpportunityFacts = {
  /** A whole `http` or `https` address, so it can be opened. */
  link: string | null;
  category: Category | null;
  mode: Mode | null;
  place: string | null;
  /** Plain text, with its own line breaks. */
  description: string | null;
};

/** What a person writes to describe an Opportunity, once it is right. */
export type OpportunityContent = OpportunityDates & OpportunityFacts & { title: string };

/** The same as it arrives, with anything missing or wrong. A fact that is not given is not there. */
export type OpportunityDraft = {
  title: string;
  applicationWindow: { opens: ExactDate | null; closes: ExactDate | null } | null;
  event: { starts: ExactDate | null; ends: ExactDate | null } | null;
} & { [Fact in keyof OpportunityFacts]?: string | null };

/** What prevents saving. `dates` is for the lack of any. */
export type Problem = {
  field: 'title' | 'dates' | 'opens' | 'closes' | 'starts' | 'ends' | 'link' | 'category' | 'mode' | 'description';
  code:
    | 'title-missing'
    | 'title-too-long'
    | 'dates-missing'
    | 'not-a-date'
    | 'closing-missing'
    | 'closes-before-opening'
    | 'start-missing'
    | 'ends-before-starting'
    | 'not-a-link'
    | 'not-a-category'
    | 'not-a-mode'
    | 'description-too-long';
};

export type ReadOpportunity = { is: 'right'; opportunity: OpportunityContent } | { is: 'wrong'; problems: Problem[] };

/** Reads what a person or their AI has written. If it cannot be saved, says every reason at once. */
export function readOpportunity(draft: OpportunityDraft): ReadOpportunity {
  const problems: Problem[] = [];
  const say = (field: Problem['field'], code: Problem['code']) => void problems.push({ field, code });

  const title = oneLine(draft.title);
  if (!title) say('title', 'title-missing');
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

  const link = oneLine(draft.link);
  if (link && !isWebAddress(link)) say('link', 'not-a-link');
  const category = oneLine(draft.category);
  if (category && !isOneOf(categories, category)) say('category', 'not-a-category');
  const mode = oneLine(draft.mode);
  if (mode && !isOneOf(modes, mode)) say('mode', 'not-a-mode');
  const place = oneLine(draft.place);
  const description = severalLines(draft.description);
  if (description && Array.from(description).length > descriptionLength) say('description', 'description-too-long');

  if (problems.length > 0) return { is: 'wrong', problems };
  // With no problems, what is required is there and what comes from a list is in it.
  return { is: 'right', opportunity: { title, applicationWindow, event, link, category, mode, place, description } as OpportunityContent };
}

function backwards(first: ExactDate | null, last: ExactDate | null): boolean {
  return !!first && !!last && isCalendarDay(first.date) && isCalendarDay(last.date) && first.date > last.date;
}

/** What was written, without line breaks or blanks around it. Nothing, if nobody could see it. */
export function oneLine(written: string | null | undefined): string | null {
  const line = (written ?? '').normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  return canBeSeen(line) ? line : null;
}

/** The same with its line breaks, which are always `\n`. */
function severalLines(written: string | null | undefined): string | null {
  const lines = (written ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();
  return canBeSeen(lines) ? lines : null;
}

/** Whether it is a whole `http` or `https` address. A browser reads `https:example.com` as a place inside Techie. */
export const isWebAddress = (written: string) => /^https?:\/\//i.test(written) && URL.canParse(written);

const isOneOf = (list: readonly string[], written: string) => list.includes(written);

/** Whether there is anything in it besides blanks and marks that nobody can see. */
const canBeSeen = (written: string) => /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u.test(written);

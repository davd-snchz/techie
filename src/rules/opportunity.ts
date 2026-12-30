import { compareDates, readDate, type DateProblem } from './exact-date.ts';

export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];
export const isStatus = (value: unknown): value is Status => statuses.some((status) => status === value);

export const categories = ['scholarship', 'internship', 'job', 'hackathon', 'course', 'talk', 'meetup', 'other'] as const;
export type Category = (typeof categories)[number];

export const modes = ['in-person', 'online', 'both'] as const;
export type Mode = (typeof modes)[number];

export const titleLength = 120;
export const descriptionLength = 2000;
export const placeLength = 200;
export const linkLength = 2000;

/** A calendar day, such as `2027-03-06`, that ends at 23:59 in the zone of the person. */
export type WholeDay = { date: string };

/** A moment, as the clocks of a time zone say it: `14:00` on a day in `America/New_York`. */
export type TimedDate = { date: string; time: string; timeZone: string };

export type ExactDate = WholeDay | TimedDate;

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

/** A date as it arrives. A time with no zone is in that of the person, and a zone with no time says nothing. */
export type DraftDate = { date: string; time?: string; timeZone?: string };

/** The same as it arrives, with anything missing or wrong. A fact that is not given is not there. */
export type OpportunityDraft = {
  title: string;
  applicationWindow: { opens: DraftDate | null; closes: DraftDate | null } | null;
  event: { starts: DraftDate | null; ends: DraftDate | null } | null;
} & { [Fact in keyof OpportunityFacts]?: string | null };

/** What prevents saving. `dates` is for the lack of any. */
export type Problem = {
  field: 'title' | 'dates' | 'opens' | 'closes' | 'starts' | 'ends' | 'link' | 'category' | 'mode' | 'place' | 'description';
  code:
    | 'title-missing'
    | 'title-too-long'
    | 'dates-missing'
    | DateProblem
    | 'closing-missing'
    | 'closes-before-opening'
    | 'start-missing'
    | 'ends-before-starting'
    /** Only for a Post. */
    | 'has-passed'
    | 'not-a-link'
    | 'link-too-long'
    | 'not-a-category'
    | 'not-a-mode'
    | 'place-too-long'
    | 'description-too-long';
};

export type ReadOpportunity = { is: 'right'; opportunity: OpportunityContent } | { is: 'wrong'; problems: Problem[] };

/** What is changed. What is left out stays as it was, also a date of a part, and `null` takes a part away. */
export type OpportunityChanges = Partial<
  Omit<OpportunityDraft, 'applicationWindow' | 'event'> & {
    applicationWindow: Partial<NonNullable<OpportunityDraft['applicationWindow']>> | null;
    event: Partial<NonNullable<OpportunityDraft['event']>> | null;
  }
>;

/** What an Opportunity had before a change. A link or a place from before there was a maximum can stay as it was. */
export type Before = Pick<OpportunityFacts, 'link' | 'place'>;

/** Reads what a person, who is in a time zone, or their AI has written. If it cannot be saved, says every reason at once. */
export const readOpportunity = (draft: OpportunityDraft, timeZone: string, before?: Before): ReadOpportunity =>
  read(draft, timeZone, before, () => true);

/**
 * The same for something that was already saved, with its changes on it. Only what they bring is judged: in another
 * zone of the account, days without a time are other moments, and that must not prevent changing the rest.
 */
export function readChanges(
  before: OpportunityContent,
  changes: OpportunityChanges,
  timeZone: string,
): { draft: OpportunityDraft; read: ReadOpportunity } {
  const { applicationWindow, event } = changes;
  const draft = { ...before, ...changes } as OpportunityDraft;
  if (applicationWindow) draft.applicationWindow = { opens: null, closes: null, ...before.applicationWindow, ...sent(applicationWindow) };
  if (event) draft.event = { starts: null, ends: null, ...before.event, ...sent(event) };

  const judged = Object.keys(changes) as (keyof OpportunityContent)[];
  const after = read(draft, timeZone, before, (field) => partsOf(field).some((part) => judged.includes(part)));
  if (after.is === 'wrong') return { draft, read: after };
  const changed = Object.fromEntries(judged.map((key) => [key, after.opportunity[key]]));
  return { draft, read: { is: 'right', opportunity: { ...before, ...changed } } };
}

/** Without what is there but undefined, which would otherwise replace what was saved. */
export function sent<Changes extends object>(changes: Changes): { [Key in keyof Changes]: Exclude<Changes[Key], undefined> } {
  return Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)) as ReturnType<typeof sent<Changes>>;
}

function partsOf(field: Problem['field']): (keyof OpportunityContent)[] {
  switch (field) {
    case 'dates':
      return ['applicationWindow', 'event'];
    case 'opens':
    case 'closes':
      return ['applicationWindow'];
    case 'starts':
    case 'ends':
      return ['event'];
    default:
      return [field];
  }
}

function read(
  draft: OpportunityDraft,
  timeZone: string,
  before: Before | undefined,
  isJudged: (field: Problem['field']) => boolean,
): ReadOpportunity {
  const problems: Problem[] = [];
  const say = (field: Problem['field'], code: Problem['code']) => {
    if (isJudged(field)) problems.push({ field, code });
  };

  const title = oneLine(draft.title);
  if (!title) say('title', 'title-missing');
  else if (isLonger(title, titleLength)) say('title', 'title-too-long');

  const { applicationWindow, event } = draft;
  if (!applicationWindow && !event) say('dates', 'dates-missing');

  const dateOf = (field: Problem['field'], given: DraftDate | null | undefined, missing?: Problem['code']): ExactDate | null => {
    if (!given) {
      if (missing) say(field, missing);
      return null;
    }
    const date = readDate(given, timeZone);
    if (!Array.isArray(date)) return date;
    for (const problem of date) say(field, problem);
    return null;
  };

  const opens = dateOf('opens', applicationWindow?.opens);
  const closes = dateOf('closes', applicationWindow?.closes, applicationWindow ? 'closing-missing' : undefined);
  if (backwards(opens, closes, timeZone)) say('closes', 'closes-before-opening');
  const starts = dateOf('starts', event?.starts, event ? 'start-missing' : undefined);
  const ends = dateOf('ends', event?.ends);
  if (backwards(starts, ends, timeZone)) say('ends', 'ends-before-starting');

  const link = oneLine(draft.link);
  if (link && !isWebAddress(link)) say('link', 'not-a-link');
  else if (link && link !== before?.link && isLonger(link, linkLength)) say('link', 'link-too-long');
  const category = oneLine(draft.category);
  if (category && !isOneOf(categories, category)) say('category', 'not-a-category');
  const mode = oneLine(draft.mode);
  if (mode && !isOneOf(modes, mode)) say('mode', 'not-a-mode');
  const place = oneLine(draft.place);
  if (place && place !== before?.place && isLonger(place, placeLength)) say('place', 'place-too-long');
  const description = severalLines(draft.description);
  if (description && isLonger(description, descriptionLength)) say('description', 'description-too-long');

  if (problems.length > 0) return { is: 'wrong', problems };
  // With no problems, each part that was given has its required date and what comes from a list is in it.
  const parts = { applicationWindow: closes && { opens, closes }, event: starts && { starts, ends } };
  return { is: 'right', opportunity: { title, ...parts, link, category, mode, place, description } as OpportunityContent };
}

const backwards = (first: ExactDate | null, last: ExactDate | null, timeZone: string) =>
  !!first && !!last && compareDates(first, last, timeZone) > 0;

/** What was written, without line breaks or blanks around it. Nothing, if nobody could see it. */
export function oneLine(written: string | null | undefined): string | null {
  const line = (written ?? '').normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  return canBeSeen(line) ? line : null;
}

/** The same with its line breaks, which are always `\n`. */
export function severalLines(written: string | null | undefined): string | null {
  const lines = (written ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();
  return canBeSeen(lines) ? lines : null;
}

/** Whether it is a whole `http` or `https` address. A browser reads `https:example.com` as a place inside Techie. */
export const isWebAddress = (written: string) => /^https?:\/\//i.test(written) && URL.canParse(written);

/** As a person counts characters. */
const isLonger = (written: string, characters: number) => Array.from(written).length > characters;

const isOneOf = (list: readonly string[], written: string) => list.includes(written);

/** Whether there is anything in it besides blanks and marks that nobody can see. */
const canBeSeen = (written: string) => /[^\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u.test(written);

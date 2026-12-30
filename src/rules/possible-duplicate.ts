import { compareDates, dateSoFar } from './exact-date';
import { isWebAddress, oneLine, type DraftDate, type ExactDate, type OpportunityContent, type OpportunityDraft, type Status } from './opportunity';

/** What has to be known of an Opportunity to tell whether another one repeats it. */
export type Comparable = Pick<OpportunityContent, 'title' | 'link' | 'applicationWindow' | 'event'> & {
  id: string;
  status: Status;
  /** For whoever is told about it: an AI has to know. */
  textFromFeed: boolean;
};

type Dates = Pick<OpportunityDraft, 'applicationWindow' | 'event'>;

/** The Opportunity that seems to be the same, and what gives it away. */
export type PossibleDuplicate = { same: 'link' | 'title'; other: Comparable };

/**
 * Looks among what a person already has, discarded or not, for something that enters their Timeline: the same
 * link, or the same title and one date in common. The link says more, so it goes first.
 */
export function possibleDuplicate(draft: OpportunityDraft, others: Comparable[], timeZone: string): PossibleDuplicate | null {
  const link = comparableLink(draft.link);
  const sameLink = link && others.find((other) => comparableLink(other.link) === link);
  if (sameLink) return { same: 'link', other: sameLink };

  const title = comparableTitle(draft.title);
  const sameTitle =
    title && others.find((other) => comparableTitle(other.title) === title && dateInCommon(draft, other, timeZone));
  return sameTitle ? { same: 'title', other: sameTitle } : null;
}

const comparableTitle = (written: string) => oneLine(written)?.toLowerCase();

/**
 * Whether two dates are the same one. A date with the time of another zone also has the day that it says there,
 * which is the one that whoever wrote the other may have read.
 */
const sameDate = (one: ExactDate, other: ExactDate, timeZone: string) =>
  compareDates(one, other, timeZone) === 0 || one.date === other.date;

/** Each date is compared with the one of its name, because the day one closes is not the day another one starts. */
function dateInCommon(draft: Dates, other: Dates, timeZone: string): boolean {
  const others: Partial<Record<string, DraftDate | null>> = { ...other.applicationWindow, ...other.event };
  return Object.entries({ ...draft.applicationWindow, ...draft.event }).some(([name, given]) => {
    const [one, another] = [dateSoFar(given, timeZone), dateSoFar(others[name], timeZone)];
    return !!one && !!another && sameDate(one, another, timeZone);
  });
}

/** A link to compare it with others: `http` or `https`, `www.` and a last bar lead to the same page. */
export function comparableLink(written: string | null | undefined): string | null {
  const link = oneLine(written);
  if (!link || !isWebAddress(link)) return null;
  const { host, pathname, search, hash } = new URL(link);
  return `${host.replace(/^www\./, '')}${pathname.replace(/\/+$/, '')}${search}${hash}`;
}

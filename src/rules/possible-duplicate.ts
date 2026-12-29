import { datesWritten } from './next-date';
import { isWebAddress, oneLine, type OpportunityContent, type OpportunityDraft, type Status } from './opportunity';

/** What has to be known of an Opportunity to tell whether another one repeats it. */
export type Comparable = Pick<OpportunityContent, 'title' | 'link' | 'applicationWindow' | 'event'> & { id: string; status: Status };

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
  const days = daysOf(draft, timeZone);
  const sameTitle =
    title && others.find((other) => comparableTitle(other.title) === title && daysOf(other, timeZone).some((day) => days.includes(day)));
  return sameTitle ? { same: 'title', other: sameTitle } : null;
}

const comparableTitle = (written: string) => oneLine(written)?.toLowerCase();

/** Each date with its name, because the day one closes is not the day another one starts. */
function daysOf({ applicationWindow, event }: Pick<OpportunityDraft, 'applicationWindow' | 'event'>, timeZone: string): string[] {
  // The day of a date is the same at any moment.
  const dates = datesWritten({ status: 'pending', applicationWindow, event }, new Date(0), timeZone);
  return dates.map(({ name, day }) => `${name} ${day}`);
}

/** A link to compare it with others: `http` or `https`, `www.` and a last bar lead to the same page. */
export function comparableLink(written: string | null | undefined): string | null {
  const link = oneLine(written);
  if (!link || !isWebAddress(link)) return null;
  const { host, pathname, search, hash } = new URL(link);
  return `${host.replace(/^www\./, '')}${pathname.replace(/\/+$/, '')}${search}${hash}`;
}

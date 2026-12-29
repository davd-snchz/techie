import { convert, dateSoFar } from './exact-date';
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

/**
 * Each date with its name, because the day one closes is not the day another one starts. A date with the time of
 * another zone has two days, the one there and the one of the person, and whoever wrote the other one may have
 * read any of them.
 */
function daysOf({ applicationWindow, event }: Pick<OpportunityDraft, 'applicationWindow' | 'event'>, timeZone: string): string[] {
  return Object.entries({ ...applicationWindow, ...event }).flatMap(([name, given]) => {
    const date = dateSoFar(given, timeZone);
    return date ? [`${name} ${date.date}`, `${name} ${convert(date, timeZone).day}`] : [];
  });
}

/** A link to compare it with others: `http` or `https`, `www.` and a last bar lead to the same page. */
export function comparableLink(written: string | null | undefined): string | null {
  const link = oneLine(written);
  if (!link || !isWebAddress(link)) return null;
  const { host, pathname, search, hash } = new URL(link);
  return `${host.replace(/^www\./, '')}${pathname.replace(/\/+$/, '')}${search}${hash}`;
}

import { asksIfApplied, passesAt, standing, type DateSeen } from './next-date';
import type { OpportunityDates, Status } from './opportunity';

/** An Opportunity that has passed. */
export type Passed<Dated> = {
  opportunity: Dated;
  /** The date that made it pass. */
  last: DateSeen;
  /** Whether to ask "Did you apply?", because the answer would bring it back. */
  asks: boolean;
};

/**
 * What has passed given its Status, the last one to do so first. The Timeline and the Black Hole open this same
 * list. What is discarded is never in it.
 */
export function whatPassed<Dated extends OpportunityDates & { status: Status }>(
  opportunities: readonly Dated[],
  now: Date,
  timeZone: string,
): Passed<Dated>[] {
  return opportunities
    .flatMap((opportunity) => {
      const stands = standing(opportunity, now, timeZone);
      return stands.is === 'passed' ? [{ opportunity, last: stands.last, asks: asksIfApplied(opportunity, now, timeZone) }] : [];
    })
    .sort((one, other) => other.last.moment.getTime() - one.last.moment.getTime());
}

/**
 * What has passed since the person last visited the Galaxy, the first one to do so first: it is what the Black Hole
 * swallows. What was already over when it was added never was a Star, so it is not here. Before their first visit there
 * is nothing to compare with.
 */
export function passedSince<Dated extends OpportunityDates & { status: Status; createdAt: Date }>(
  opportunities: readonly Dated[],
  lastVisit: Date | null,
  now: Date,
  timeZone: string,
): Passed<Dated>[] {
  if (!lastVisit) return [];
  return whatPassed(opportunities, now, timeZone)
    .filter(({ opportunity, last }) => last.moment > lastVisit && last.moment > opportunity.createdAt)
    .reverse();
}

/** When the next Opportunity passes, if any is ahead. */
export function nextToPass(opportunities: readonly (OpportunityDates & { status: Status })[], now: Date, timeZone: string): Date | null {
  const ahead = opportunities.flatMap((opportunity) => passesAt(opportunity, now, timeZone) ?? []).filter((moment) => moment > now);
  return ahead.length > 0 ? new Date(Math.min(...ahead.map((moment) => moment.getTime()))) : null;
}

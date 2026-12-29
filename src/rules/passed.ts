import { asksIfApplied, standing, type DateSeen } from './next-date';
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

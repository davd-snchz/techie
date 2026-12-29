import { datesOf, standing, type DateSeen } from './next-date';
import type { OpportunityDates, Status } from './opportunity';

/** An Opportunity with something still ahead, and what it counts by. */
export type Ahead<Dated> = {
  opportunity: Dated;
  next: DateSeen;
  /** There is nothing left to be in time for, so it goes after all the others. */
  goesLast: boolean;
};

/**
 * Who speaks first, and who comes after: from the least time left until its Next Date to the most. The Timeline
 * and the Galaxy share this order. What has passed or is discarded is left out.
 */
export function inOrder<Dated extends OpportunityDates & { status: Status }>(
  opportunities: readonly Dated[],
  now: Date,
  timeZone: string,
): Ahead<Dated>[] {
  return opportunities
    .flatMap((opportunity) => {
      const stands = standing(opportunity, now, timeZone);
      return stands.is === 'ahead' ? [{ opportunity, next: stands.next, goesLast: goesLast(opportunity, stands.next, now, timeZone) }] : [];
    })
    .sort((one, other) => Number(one.goesLast) - Number(other.goesLast) || one.next.moment.getTime() - other.next.moment.getTime());
}

/** What is applied to and has only an Application Window, and an Event under way from the day after it starts. */
function goesLast(opportunity: OpportunityDates & { status: Status }, next: DateSeen, now: Date, timeZone: string): boolean {
  if (opportunity.status === 'applied' && !opportunity.event) return true;
  const starts = datesOf(opportunity, now, timeZone).find(({ name }) => name === 'starts');
  return next.name === 'ends' && !!starts && starts.daysLeft < 0;
}

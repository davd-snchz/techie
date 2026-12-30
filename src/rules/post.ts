import { datesOf, standing, type DateSeen, type Standing } from './next-date';
import { readOpportunity, type OpportunityDates, type OpportunityDraft, type ReadOpportunity, type Status } from './opportunity';

/** How many Posts the Feed gives at a time. */
export const pageSize = 20;

/** The first zone where a day ends. What has not passed there has passed nowhere. */
const firstZone = 'Etc/GMT-14';

type StandingOfPost = Exclude<Standing, { is: 'discarded' }>;

/**
 * Where a Post stands for whoever looks: always as something pending, because it says nothing of its author's
 * Status. `own` is the Status of the copy that whoever looks has: once applied or discarded, nothing is urgent.
 */
export function standingOfPost({ applicationWindow, event }: OpportunityDates, now: Date, timeZone: string, own: Status = 'pending'): StandingOfPost {
  const stands = standing({ applicationWindow, event, status: 'pending' }, now, timeZone) as StandingOfPost;
  return stands.is === 'ahead' ? { is: 'ahead', next: asUrgentAs(own)(stands.next) } : stands;
}

/** Every date of a Post, for whoever looks. */
export const datesOfPost = ({ applicationWindow, event }: OpportunityDates, now: Date, timeZone: string, own: Status = 'pending'): DateSeen[] =>
  datesOf({ applicationWindow, event, status: 'pending' }, now, timeZone).map(asUrgentAs(own));

const asUrgentAs = (own: Status) => (date: DateSeen): DateSeen => ({ ...date, urgent: date.urgent && own === 'pending' });

/** Whether something can be in the Feed for a person, whatever its Status. */
export const isAhead = (dates: OpportunityDates, now: Date, timeZone: string) => standingOfPost(dates, now, timeZone).is === 'ahead';

/** Whether it is still ahead for everyone, so that there is no need to know the zone of whoever looks. */
export const aheadEverywhere = (dates: OpportunityDates, now: Date) => isAhead(dates, now, firstZone);

/** Reads what a person wants to publish. Besides what prevents saving an Opportunity, it cannot have passed. */
export function readPost(draft: OpportunityDraft, now: Date, timeZone: string): ReadOpportunity {
  const read = readOpportunity(draft, timeZone);
  if (read.is === 'wrong') return read;
  const stands = standingOfPost(read.opportunity, now, timeZone);
  if (stands.is === 'ahead') return read;
  const { name } = stands.last;
  return { is: 'wrong', problems: [{ field: name === 'ends' && !read.opportunity.event?.ends ? 'starts' : name, code: 'has-passed' }] };
}

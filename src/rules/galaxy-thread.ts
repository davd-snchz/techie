import type { DateName } from './next-date';
import type { Status } from './opportunity';

/**
 * Something that joins two dates of an Opportunity along its Arm. Without `from` it leaves the Black Hole. All but
 * the thread are blades, thick at `from` and sharp at `to`: an Application Window that is open, one that is not open
 * yet, one already applied to, and how long an Event lasts.
 */
export type Along = { is: 'open' | 'not-open' | 'hollow' | 'event' | 'thread'; from: DateName | null; to: DateName };

type Named = { name: DateName };

/** Which of the dates still ahead are Stars. An Event of several days is only one, and its tail says when it ends. */
export const starsOf = <Date extends Named>(dates: readonly Date[]): Date[] =>
  dates.filter(({ name }) => name !== 'ends' || !has(dates, 'starts'));

/** What appears when an Opportunity is selected, from its dates still ahead. */
export function alongTheArm(dates: readonly Named[], status: Status): Along[] {
  const [opens, closes, starts, ends] = (['opens', 'closes', 'starts', 'ends'] as const).map((name) => has(dates, name));
  const along: Along[] = [];
  if (closes) along.push(opens ? { is: 'not-open', from: 'opens', to: 'closes' } : { is: status === 'applied' ? 'hollow' : 'open', from: null, to: 'closes' });
  if (closes && (starts || ends)) along.push({ is: 'thread', from: 'closes', to: starts ? 'starts' : 'ends' });
  if (ends && (starts || !closes)) along.push({ is: 'event', from: starts ? 'starts' : null, to: 'ends' });
  return along;
}

const has = (dates: readonly Named[], wanted: DateName): boolean => dates.some(({ name }) => name === wanted);

import { dateNames, datesOf, type DateName, type DateSeen } from './next-date';
import type { OpportunityDates, Status } from './opportunity';
import type { Ahead } from './who-speaks-first';

/** A date of an Opportunity as it is drawn: a branch in the Timeline of a phone, and also what the Galaxy and the Feed draw. */
export type Branch = {
  date: DateSeen;
  /** Whether it is the Next Date. The others are quieter. */
  isNext: boolean;
  /** For a closing date or an end: whether applications are already open, or the Event under way. */
  begun: boolean;
  /** For a start: whether the Event goes on for more days. */
  lasts: boolean;
};

/** An Opportunity with its branches. */
export type Limb<Dated> = Ahead<Dated> & { branches: Branch[] };

/** One branch for each date still ahead: first the Next Date, and then what comes after it in the Opportunity. */
export function branchesOf(
  { opportunity, next }: Pick<Ahead<OpportunityDates & { status: Status }>, 'opportunity' | 'next'>,
  now: Date,
  timeZone: string,
): Branch[] {
  const dates = datesOf(opportunity, now, timeZone);
  const dateOf = (name: DateName) => dates.find((date) => date.name === name);
  const [opens, starts, ends] = [dateOf('opens'), dateOf('starts'), dateOf('ends')];
  const lasts = lastsDays(starts, ends);

  const others = dates.filter(
    ({ name, passed }) => !passed && dateNames.indexOf(name) > dateNames.indexOf(next.name) && (name !== 'ends' || lasts),
  );
  return [next, ...others].map((date) => ({
    date,
    isNext: date === next,
    begun: (date.name === 'closes' && (!opens || opens.passed)) || (date.name === 'ends' && !!starts?.passed),
    lasts: date.name === 'starts' && lasts,
  }));
}

/** Whether an Event goes on for more than a day. */
export function eventLasts(dated: OpportunityDates, now: Date, timeZone: string): boolean {
  const dates = datesOf({ ...dated, status: 'pending' }, now, timeZone);
  return lastsDays(dates.find(({ name }) => name === 'starts'), dates.find(({ name }) => name === 'ends'));
}

const lastsDays = (starts: DateSeen | undefined, ends: DateSeen | undefined) => !!starts && !!ends && ends.day !== starts.day;

/** `week` is this week, a month is as `2027-03`, and `last` holds what goes after all the others. */
export type Group<Dated> = {
  /** None for the branch at the top when another date comes sooner. */
  name: string | null;
  branches: (Branch & {
    opportunity: Dated;
    /** How many whole weeks before it have nothing, if they are three or more. */
    emptyWeeks: number;
  })[];
};

const aWeek = 7;
const longStretch = 3 * aWeek;

/**
 * The branches of the Timeline from top to bottom. The Opportunities come in the order of who speaks first: the
 * first one stays at the top, and the rest of the dates go in order of time.
 */
export function inGroups<Dated>(limbs: readonly Limb<Dated>[]): Group<Dated>[] {
  const all = limbs.flatMap(({ opportunity, goesLast, branches }) => branches.map((branch) => ({ ...branch, opportunity, goesLast })));
  const [top] = all;
  if (!top) return [];

  const sorted = all.toSorted(
    (one, other) => Number(one.goesLast) - Number(other.goesLast) || one.date.moment.getTime() - other.date.moment.getTime(),
  );
  let before = 0;
  const placed = sorted.map(({ goesLast, ...branch }): { name: string | null; branch: Group<Dated>['branches'][number] } => {
    const { daysLeft, day } = branch.date;
    const empty = goesLast ? 0 : daysLeft - before;
    before = daysLeft;
    return {
      name: goesLast ? 'last' : daysLeft <= aWeek ? 'week' : day.slice(0, 7),
      branch: { ...branch, emptyWeeks: empty >= longStretch ? Math.floor(empty / aWeek) : 0 },
    };
  });

  const isTop = ({ branch }: (typeof placed)[number]) => branch.date === top.date;
  if (!isTop(placed[0]!)) {
    const [first] = placed.splice(placed.findIndex(isTop), 1);
    // What is empty before it is not next to it.
    placed.unshift({ name: null, branch: { ...first!.branch, emptyWeeks: 0 } });
  }

  const groups: Group<Dated>[] = [];
  for (const { name, branch } of placed) {
    const group = groups.at(-1);
    if (group?.name === name) group.branches.push(branch);
    else groups.push({ name, branches: [branch] });
  }
  return groups;
}

/**
 * The branch of the one that speaks first, which the phone draws apart, and the groups of the line without it. The
 * stretch right under today goes on being the one from today to the first date of all, which is often the one apart:
 * counted from there on, it would say that there is nothing while that one is about to come.
 */
export function firstAndLine<Dated>(limbs: readonly Limb<Dated>[]): { first: Group<Dated>['branches'][number] | undefined; groups: Group<Dated>[] } {
  const [top, ...rest] = inGroups(limbs);
  if (!top) return { first: undefined, groups: [] };
  const [first, ...others] = top.branches;
  const [next, ...further] = others.length > 0 ? [{ ...top, branches: others }, ...rest] : rest;
  if (!first || !next) return { first, groups: [] };
  // With no group of its own, another date comes sooner. What goes last is not in order of time.
  if (top.name === null || next.name === 'last') return { first, groups: [next, ...further] };
  const [soonest, ...after] = next.branches;
  return { first, groups: [{ ...next, branches: [{ ...soonest!, emptyWeeks: first.emptyWeeks }, ...after] }, ...further] };
}

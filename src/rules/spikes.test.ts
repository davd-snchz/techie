import { expect, test } from 'vitest';
import { branchesOf } from './branches';
import type { OpportunityDates, Status } from './opportunity';
import { datesWritten, furtherOn, nowAt, perDay, plant, spikeAt } from './spikes';
import { inOrder } from './who-speaks-first';

const madrid = 'Europe/Madrid';
const now = new Date('2027-03-06T12:00:00Z');

type Days = { opens?: string; closes?: string; starts?: string; ends?: string };

function opportunity(name: string, { opens, closes, starts, ends }: Days, status: Status = 'pending'): OpportunityDates & { name: string; status: Status } {
  const on = (date: string | undefined) => (date ? { date } : null);
  return {
    name,
    status,
    applicationWindow: closes ? { opens: on(opens), closes: { date: closes } } : null,
    event: starts ? { starts: { date: starts }, ends: on(ends) } : null,
  };
}

const spikes = (...given: ReturnType<typeof opportunity>[]) =>
  plant(inOrder(given, now, madrid).map((ahead) => ({ ...ahead, branches: branchesOf(ahead, now, madrid) })), perDay.weeks);

test('an Opportunity is one spike on its Next Date: Applications go up and Events go down', () => {
  const planted = spikes(
    opportunity('open', { closes: '2027-03-10', starts: '2027-04-10' }),
    opportunity('not open yet', { opens: '2027-03-11', closes: '2027-03-20' }),
    opportunity('applied, with an Event', { closes: '2027-03-12', starts: '2027-03-15', ends: '2027-03-17' }, 'applied'),
    opportunity('applied, with only a window', { closes: '2027-03-08' }, 'applied'),
    opportunity('under way', { starts: '2027-03-01', ends: '2027-03-09' }),
  );
  expect(planted.map(({ opportunity: { name }, side, branch }) => `${name}: ${side}, ${branch.date.name} in ${branch.date.daysLeft}`)).toEqual([
    'open: up, closes in 4',
    'not open yet: up, opens in 5',
    'applied, with an Event: down, starts in 9',
    'applied, with only a window: up, closes in 2',
    'under way: down, ends in 3',
  ]);
});

test('it stands as far as its date, and the closer the date, the longer it is', () => {
  const [today, week, month, year, later] = spikes(
    ...['2027-03-06', '2027-03-13', '2027-04-06', '2028-03-06', '2029-03-06'].map((closes) => opportunity(closes, { closes })),
  );
  expect(week!.x - today!.x).toBe(7 * 30);
  expect(month!.x - today!.x).toBe(31 * 30);
  expect(today!.length).toBeGreaterThan(week!.length);
  expect(week!.length).toBeGreaterThan(month!.length);
  expect(month!.length).toBeGreaterThan(year!.length);
  // However far it is, it can be seen.
  expect(later!.length).toBeGreaterThan(40);
});

test('those of one day stand together without covering each other, and never reach the next day', () => {
  const sameDay = Array.from({ length: 12 }, (_, index) => opportunity(`${index}`, { closes: '2027-03-31' }));
  const planted = spikes(...sameDay, opportunity('the day after', { closes: '2027-04-01' }), opportunity('its Event', { starts: '2027-03-31' }));
  const crowd = planted.slice(0, 12).map(({ x }) => x);
  expect(new Set(crowd).size).toBe(12);
  expect(crowd).toEqual(crowd.toSorted((one, other) => one - other));
  const after = planted.find(({ opportunity: { name } }) => name === 'the day after')!;
  expect(after.x - crowd[0]!).toBe(30);
  expect(after.x - crowd.at(-1)!).toBeGreaterThanOrEqual(2);
  // Below the line there is nobody else that day.
  expect(planted.find(({ side }) => side === 'down')!.x).toBe(crowd[0]);

  const [one, other] = spikes(opportunity('one', { closes: '2027-03-31' }), opportunity('other', { closes: '2027-03-31' }));
  expect(other!.x - one!.x).toBe(10);
});

test('what is beyond five years stands together after the end of the scale', () => {
  const [inFive, beyond, farBeyond] = spikes(
    ...['2032-02-01', '2033-01-01', '2950-01-01'].map((closes) => opportunity(closes, { closes })),
  );
  expect(beyond!.x).toBeGreaterThan(inFive!.x);
  expect(farBeyond!.x).toBeGreaterThan(beyond!.x);
  expect(farBeyond!.x).toBeLessThan(60_000);
  // No date is written where they stand, which would be another one.
  expect(beyond!.x - datesWritten([beyond!], '2027-03-06', perDay.weeks).at(-1)!.x).toBeGreaterThan(100);
});

test('a date is written every week, as far as the last spike and at least across the widest screen', () => {
  const near = datesWritten(spikes(opportunity('near', { closes: '2027-03-10' })), '2027-03-06', perDay.weeks);
  expect(near.slice(0, 2)).toEqual([
    { day: '2027-03-13', x: 370 },
    { day: '2027-03-20', x: 580 },
  ]);
  expect(near.at(-1)!.x).toBeGreaterThan(3840);

  const far = datesWritten(spikes(opportunity('far', { closes: '2028-03-06' })), '2027-03-06', perDay.weeks);
  expect(far.at(-1)!.day >= '2028-03-06').toBe(true);
  expect(far.at(-1)!.day < '2028-04-06').toBe(true);

  expect(datesWritten(spikes(opportunity('never', { closes: '2950-01-01' })), '2027-03-06', perDay.weeks).length).toBeLessThan(300);
});

test('pointing takes the nearest spike of that side, along its slant', () => {
  const planted = spikes(
    opportunity('one', { closes: '2027-03-31' }),
    opportunity('other', { closes: '2027-03-31' }),
    opportunity('below', { starts: '2027-03-31' }),
  );
  const [one, other, below] = ['one', 'other', 'below'].map((name) => planted.find(({ opportunity }) => opportunity.name === name)!);
  const at = (side: 'up' | 'down', x: number, away: number) => spikeAt({ side, x, away }, planted)?.opportunity.name;

  expect(at('up', one!.x, 2)).toBe('one');
  expect(at('up', other!.x, 2)).toBe('other');
  expect(at('down', below!.x, 2)).toBe('below');
  // They lean to the right as they leave the line, one pixel of every five.
  expect(at('up', one!.x + 10, 50)).toBe('one');
  expect(at('up', other!.x + 10, 50)).toBe('other');
  // Far to one side, or far above its tip, there is nothing.
  expect(at('up', one!.x - 40, 2)).toBeUndefined();
  expect(at('up', one!.x + 36, 180)).toBeUndefined();

  // The one that speaks is longer, and the blade at its tip is a part of it.
  const besideTheTip = { side: 'up' as const, x: one!.x - 40, away: 140 };
  expect(spikeAt(besideTheTip, planted)).toBeUndefined();
  expect(spikeAt(besideTheTip, planted, one)).toBe(one);
});

test('how many are further on, and where to go to see the first of them', () => {
  const planted = spikes(
    opportunity('near', { closes: '2027-03-10' }),
    opportunity('in June', { closes: '2027-06-10' }),
    opportunity('in May', { starts: '2027-05-10' }),
  );
  expect(furtherOn(planted, 1000)).toEqual({ howMany: 2, nearest: nowAt + 65 * 30 });
  expect(furtherOn(planted, 100_000)).toEqual({ howMany: 0, nearest: null });
});

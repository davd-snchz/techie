import { expect, test } from 'vitest';
import { branchesOf } from './branches';
import type { OpportunityDates, Status } from './opportunity';
import { datesWritten, furtherOn, inSight, leftOf, nowAt, plant, rulerOf, spikeAt, type Scale } from './spikes';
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

const limbs = (...given: ReturnType<typeof opportunity>[]) =>
  inOrder(given, now, madrid).map((ahead) => ({ ...ahead, branches: branchesOf(ahead, now, madrid) }));

const spikesIn = (scale: Scale, ...given: ReturnType<typeof opportunity>[]) => plant(limbs(...given), rulerOf(scale, limbs(...given)));
const spikes = (...given: ReturnType<typeof opportunity>[]) => spikesIn('weeks', ...given);
const weeks = rulerOf('weeks', []);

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
  expect(later!.length).toBeGreaterThan(24);
});

test('at rest it is half retracted: 55 % of what it was, from 120 pixels today to 50 the furthest ones', () => {
  const [today, later] = spikes(...['2027-03-06', '2029-03-06'].map((closes) => opportunity(closes, { closes })));
  expect(today!.length).toBe(66);
  expect(later!.length).toBe(28);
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
  expect(beyond!.x - datesWritten([beyond!], '2027-03-06', weeks).at(-1)!.x).toBeGreaterThan(100);
});

test('a date is written every week, as far as the last spike and at least across the widest screen', () => {
  const near = datesWritten(spikes(opportunity('near', { closes: '2027-03-10' })), '2027-03-06', weeks);
  expect(near.slice(0, 2)).toEqual([
    { day: '2027-03-13', x: 370 },
    { day: '2027-03-20', x: 580 },
  ]);
  expect(near.at(-1)!.x).toBeGreaterThan(3840);

  const far = datesWritten(spikes(opportunity('far', { closes: '2028-03-06' })), '2027-03-06', weeks);
  expect(far.at(-1)!.day >= '2028-03-06').toBe(true);
  expect(far.at(-1)!.day < '2028-04-06').toBe(true);

  expect(datesWritten(spikes(opportunity('never', { closes: '2950-01-01' })), '2027-03-06', weeks).length).toBeLessThan(300);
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

test('at rest it can be pointed at from a little further than its tip, but not from anywhere above it', () => {
  const [one] = spikes(opportunity('far', { closes: '2029-03-06' }));
  const above = (beyond: number) => spikeAt({ side: 'up', x: one!.x + (one!.length + beyond) / 5, away: one!.length + beyond }, [one!]);
  expect(above(0)).toBe(one);
  // Its whole length was 50, and it was reached from 64.
  expect(one!.length + 36).toBe(64);
  expect(above(36)).toBe(one);
  expect(above(50)).toBeUndefined();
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

test('in days, those of one day stand far enough apart to point at each, however many they are', () => {
  const on = (day: string, howMany: number) => Array.from({ length: howMany }, (_, index) => opportunity(`${day} ${index}`, { closes: day }));
  for (const howMany of [2, 7, 12, 40]) {
    const planted = spikesIn('days', ...on('2027-03-10', howMany), ...on('2027-03-11', 1), ...on('2027-03-12', 1));
    const [day, next, after] = [planted.slice(0, howMany), planted[howMany]!, planted[howMany + 1]!];
    day.slice(1).forEach(({ x }, index) => expect(x - day[index]!.x).toBeGreaterThanOrEqual(12));
    expect(next.x - day.at(-1)!.x).toBeGreaterThanOrEqual(24);
    // Every day is as wide, so the line is still true to time.
    expect(next.x - day[0]!.x).toBe(after.x - next.x);
  }
});

test('a full week fits on a screen in days, and half a year in months', () => {
  const [inAWeek] = spikesIn('days', opportunity('in a week', { closes: '2027-03-13' }));
  expect(inAWeek!.x).toBeLessThan(1280);
  const [inHalfAYear] = spikesIn('months', opportunity('in half a year', { closes: '2027-09-06' }));
  expect(inHalfAYear!.x).toBeGreaterThan(1280);
  expect(inHalfAYear!.x).toBeLessThan(2100);
});

test('in days every day has its date, and in months one of every two weeks', () => {
  const near = [opportunity('near', { closes: '2027-03-10' })];
  const written = (scale: Scale) => datesWritten(spikesIn(scale, ...near), '2027-03-06', rulerOf(scale, limbs(...near)));
  expect(written('days').slice(0, 3).map(({ day }) => day)).toEqual(['2027-03-07', '2027-03-08', '2027-03-09']);
  expect(written('months').slice(0, 3).map(({ day }) => day)).toEqual(['2027-03-20', '2027-04-03', '2027-04-17']);
  for (const scale of ['days', 'months'] as const) {
    const dates = written(scale);
    // Room for a weekday, a day, a month and a year.
    expect(dates[1]!.x - dates[0]!.x).toBeGreaterThanOrEqual(130);
    expect(dates.at(-1)!.x).toBeGreaterThan(3800);
  }
});

test('changing the scale keeps what was in sight: the one selected, or the day in the middle', () => {
  const given = [
    ...Array.from({ length: 12 }, (_, index) => opportunity(`${index}`, { closes: '2027-04-05' })),
    opportunity('far', { closes: '2027-09-06' }),
  ];
  const [inDays, inWeeks] = [spikesIn('days', ...given), spikesIn('weeks', ...given)];
  const [days, inAMonth] = [rulerOf('days', limbs(...given)), 160 + 30 * 30];
  const window = { left: 500, width: 1000 };

  // The last one of a full day is seen at the same place of the screen, whatever the room between them is.
  const selected = inWeeks[11]!;
  const kept = inSight(window, inWeeks, weeks, selected);
  expect(inDays[11]!.x - leftOf(kept, inDays, days)).toBe(selected.x - 500);

  // Selected but out of sight, or none: the day in the middle.
  for (const none of [undefined, inWeeks[12]]) {
    const middle = inSight({ left: inAMonth - 500, width: 1000 }, inWeeks, weeks, none);
    expect(leftOf(middle, inDays, days)).toBe(160 + 30 * days.perDay - 500);
  }

  // At today it stays at today.
  expect(leftOf(inSight({ left: 0, width: 1000 }, inWeeks, weeks), inDays, days)).toBe(0);
});

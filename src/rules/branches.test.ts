import { expect, test } from 'vitest';
import { branchesOf, eventLasts, firstAndLine, inGroups, type Limb } from './branches';
import type { OpportunityDates, Status } from './opportunity';
import { inOrder } from './who-speaks-first';

const madrid = 'Europe/Madrid';
const today = '2027-03-06T12:00:00Z';

type Days = { opens?: string; closes?: string; starts?: string; ends?: string };
type Named = OpportunityDates & { name: string; status: Status };

function opportunity(name: string, status: Status, { opens, closes, starts, ends }: Days): Named {
  const on = (date: string | undefined) => (date ? { date } : null);
  return {
    name,
    status,
    applicationWindow: closes ? { opens: on(opens), closes: { date: closes } } : null,
    event: starts ? { starts: { date: starts }, ends: on(ends) } : null,
  };
}

const limbs = (given: Named[], now = today): Limb<Named>[] =>
  inOrder(given, new Date(now), madrid).map((ahead) => ({ ...ahead, branches: branchesOf(ahead, new Date(now), madrid) }));

/** `opens in 4*, closes in 14`: the star is for the Next Date. */
function say(status: Status, days: Days, day: string) {
  const [limb] = limbs([opportunity('it', status, days)], `${day}T12:00:00Z`);
  return limb?.branches.map(({ date, isNext }) => `${date.name} in ${date.daysLeft}${isNext ? '*' : ''}`).join(', ');
}

const both = { opens: '2027-03-10', closes: '2027-03-20', starts: '2027-04-01', ends: '2027-04-03' };

test.each<[string, Status, Days, [day: string, said: string | undefined][]]>([
  [
    'pending, with a window and an Event: every date still ahead',
    'pending',
    both,
    [
      ['2027-03-06', 'opens in 4*, closes in 14, starts in 26, ends in 28'],
      ['2027-03-11', 'closes in 9*, starts in 21, ends in 23'],
      ['2027-03-21', undefined],
    ],
  ],
  [
    'applied, with an Event: nothing of its window, even if it is still open',
    'applied',
    both,
    [
      ['2027-03-06', 'starts in 26*, ends in 28'],
      ['2027-04-02', 'ends in 1*'],
    ],
  ],
  ['applied, only a window', 'applied', { opens: '2027-03-10', closes: '2027-03-20' }, [['2027-03-06', 'opens in 4*, closes in 14']]],
  [
    'a window that closes after the Event starts',
    'pending',
    { closes: '2027-04-05', starts: '2027-04-01', ends: '2027-04-10' },
    [
      ['2027-03-31', 'closes in 5*, starts in 1, ends in 10'],
      ['2027-04-02', 'closes in 3*, ends in 8'],
    ],
  ],
  ['an Event that starts and ends on the same day has one branch', 'pending', { starts: '2027-04-01', ends: '2027-04-01' }, [['2027-03-31', 'starts in 1*']]],
  [
    'a window of one day: both dates until it comes, and that day only the closing',
    'pending',
    { opens: '2027-03-10', closes: '2027-03-10' },
    [
      ['2027-03-09', 'opens in 1*, closes in 1'],
      ['2027-03-10', 'closes in 0*'],
    ],
  ],
])('%s', (_, status, days, story) => {
  expect(story.map(([day]) => [day, say(status, days, day)])).toEqual(story);
});

test('a closing or an end knows whether what it ends has begun, and a start whether there are more days', () => {
  const seen = (days: Days, day: string) =>
    limbs([opportunity('it', 'pending', days)], `${day}T12:00:00Z`)[0]!.branches.map(({ date, begun, lasts }) => [date.name, begun, lasts]);

  expect(seen(both, '2027-03-06')).toEqual([
    ['opens', false, false],
    ['closes', false, false],
    ['starts', false, true],
    ['ends', false, false],
  ]);
  expect(seen({ closes: '2027-04-05', starts: '2027-04-01', ends: '2027-04-10' }, '2027-04-02')).toEqual([
    ['closes', true, false],
    ['ends', true, false],
  ]);
  expect(seen({ starts: '2027-04-01' }, '2027-03-06')).toEqual([['starts', false, false]]);
});

test('an Event that starts at an hour and has no written end gets no branch for it until it is what counts', () => {
  // It takes place in New York, where the day ends at 05:59 of the next one in Madrid.
  const talk: Named = {
    name: 'talk',
    status: 'pending',
    applicationWindow: null,
    event: { starts: { date: '2027-03-06', time: '18:00', timeZone: 'America/New_York' }, ends: null },
  };
  const at = (now: string) =>
    limbs([talk], now).flatMap(({ goesLast, branches }) =>
      branches.map(({ date, isNext, begun, lasts }) => ({ name: date.name, day: date.day, time: date.time, daysLeft: date.daysLeft, isNext, begun, lasts, goesLast })),
    );
  const start = { name: 'starts', day: '2027-03-07', time: '00:00', daysLeft: 1, isNext: true, begun: false, lasts: false, goesLast: false };
  const end = { name: 'ends', day: '2027-03-07', time: '05:59', daysLeft: 0, isNext: true, begun: true, lasts: false, goesLast: false };

  expect(at('2027-03-06T22:59:00Z')).toEqual([start]);
  // Under way, and still the day it starts, so it keeps its place.
  expect(at('2027-03-06T23:00:00Z')).toEqual([end]);
  expect(at('2027-03-07T04:58:59Z')).toEqual([end]);
  expect(at('2027-03-07T04:59:00Z')).toEqual([]);
});

test('that end goes last if, for the person, it falls on the day after the start', () => {
  // From 20:00 to 23:59 in Lisbon, which is an hour behind Madrid.
  const dinner: Named = {
    name: 'dinner',
    status: 'pending',
    applicationWindow: null,
    event: { starts: { date: '2027-03-06', time: '20:00', timeZone: 'Europe/Lisbon' }, ends: null },
  };
  const at = (now: string) => limbs([dinner], now).map(({ next, goesLast }) => [next.name, next.day, next.daysLeft, goesLast]);

  expect(at('2027-03-06T21:00:00Z')).toEqual([['ends', '2027-03-07', 1, false]]);
  expect(at('2027-03-06T23:30:00Z')).toEqual([['ends', '2027-03-07', 0, true]]);
});

/** Each group as `week: it opens*, other closes`. `(4 weeks)` goes before a branch with nothing in the four before it. */
const groups = (...given: Named[]) =>
  inGroups(limbs(given)).map(
    ({ name, branches }) =>
      `${name}: ${branches.map(({ opportunity, date, isNext, emptyWeeks }) => `${emptyWeeks ? `(${emptyWeeks} weeks) ` : ''}${opportunity.name} ${date.name}${isNext ? '*' : ''}`).join(', ')}`,
  );

test('the branches are in order of time, under "This week" and then by month', () => {
  expect(
    groups(
      opportunity('hackathon', 'pending', { closes: '2027-03-13', starts: '2027-04-01' }),
      opportunity('grant', 'pending', { closes: '2027-03-14' }),
      opportunity('talk', 'applied', { closes: '2027-03-07', starts: '2027-03-08' }),
      opportunity('course', 'pending', { opens: '2027-03-20', closes: '2027-04-10' }),
    ),
  ).toEqual(['week: talk starts*, hackathon closes*', '2027-03: grant closes*, course opens*', '2027-04: hackathon starts, course closes']);
});

test('the one that speaks first stays at the top, with no group if another date comes sooner', () => {
  expect(
    groups(
      opportunity('grant', 'pending', { closes: '2027-03-20', starts: '2027-03-10' }),
      opportunity('course', 'pending', { closes: '2027-03-22' }),
    ),
  ).toEqual(['null: grant closes*', 'week: grant starts', '2027-03: course closes*']);
});

test('what goes after all the others has a group of its own, with all its branches', () => {
  expect(
    groups(
      opportunity('applied window', 'applied', { opens: '2027-03-08', closes: '2027-03-20' }),
      opportunity('under way', 'pending', { starts: '2027-03-01', ends: '2027-03-09' }),
      opportunity('far', 'pending', { closes: '2027-03-25' }),
    ),
  ).toEqual(['2027-03: far closes*', 'last: applied window opens*, under way ends*, applied window closes']);
  expect(groups(opportunity('under way', 'pending', { starts: '2027-03-01', ends: '2027-03-09' }))).toEqual(['last: under way ends*']);
});

test('an empty stretch of three weeks or more is told, also from today', () => {
  // 26 March is 20 days away, and 27 March is 21.
  expect(groups(opportunity('near', 'pending', { closes: '2027-03-26' }), opportunity('next', 'pending', { closes: '2027-04-15' }))).toEqual([
    '2027-03: near closes*',
    '2027-04: next closes*',
  ]);
  expect(groups(opportunity('near', 'pending', { closes: '2027-03-27' }), opportunity('next', 'pending', { closes: '2027-05-01' }))).toEqual([
    '2027-03: (3 weeks) near closes*',
    '2027-05: (5 weeks) next closes*',
  ]);
});

test('an empty stretch counts neither what goes last nor forgets the one at the top', () => {
  expect(
    groups(
      opportunity('top', 'pending', { closes: '2027-04-05', starts: '2027-03-10' }),
      opportunity('later', 'pending', { closes: '2027-05-05' }),
      opportunity('applied window', 'applied', { closes: '2028-01-01' }),
    ),
  ).toEqual(['null: top closes*', 'week: top starts', '2027-05: (4 weeks) later closes*', 'last: applied window closes*']);
});

test('with the first one apart, the stretch under today is empty of its date too', () => {
  const line = (...given: Named[]) => {
    const { first, groups } = firstAndLine(limbs(given));
    return [first?.opportunity.name, ...groups.map(({ name, branches }) => `${name}: ${branches.map(({ opportunity, date, emptyWeeks }) => `${opportunity.name} ${date.name}, ${emptyWeeks} weeks`).join('; ')}`)];
  };
  // It closes in 4 days, so the next weeks are not empty, however far the rest is.
  expect(line(opportunity('hackathon', 'pending', { closes: '2027-03-10', starts: '2027-04-10' }), opportunity('course', 'pending', { closes: '2027-05-10' }))).toEqual([
    'hackathon',
    '2027-04: hackathon starts, 0 weeks',
    '2027-05: course closes, 4 weeks',
  ]);
  // In 60 days and in 91: from today there is nothing for 8 weeks, and not for 4.
  expect(line(opportunity('grant', 'pending', { closes: '2027-05-05' }), opportunity('course', 'pending', { closes: '2027-06-05' }))).toEqual(['grant', '2027-06: course closes, 8 weeks']);
  // Another date comes sooner, so the stretch is already the one from today.
  expect(line(opportunity('grant', 'pending', { closes: '2027-05-10', starts: '2027-04-01' }))).toEqual(['grant', '2027-04: grant starts, 3 weeks']);
  // What goes last has no place in time.
  expect(line(opportunity('grant', 'pending', { closes: '2027-05-05' }), opportunity('applied window', 'applied', { closes: '2027-03-20' }))).toEqual(['grant', 'last: applied window closes, 0 weeks']);
  expect(line()).toEqual([undefined]);
});

test('nothing ahead has no groups', () => {
  expect(groups()).toEqual([]);
});

test('an Event lasts when it ends on another day, whatever its Status', () => {
  const lasts = (days: Days) => eventLasts(opportunity('it', 'discarded', days), new Date(today), madrid);
  expect(lasts({ starts: '2027-04-10', ends: '2027-04-12' })).toBe(true);
  expect(lasts({ starts: '2027-04-10', ends: '2027-04-10' })).toBe(false);
  expect(lasts({ starts: '2027-04-10' })).toBe(false);
  expect(lasts({ closes: '2027-04-10' })).toBe(false);
});

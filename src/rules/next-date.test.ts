import { expect, test } from 'vitest';
import { asksIfApplied, datesOf, eventAhead, standing } from './next-date';
import type { Status } from './opportunity';

const madrid = 'Europe/Madrid';
const both = { opens: '2027-03-10', closes: '2027-03-20', starts: '2027-04-01', ends: '2027-04-03' };
const window = { opens: '2027-03-10', closes: '2027-03-20' };
const event = { starts: '2027-04-01', ends: '2027-04-03' };

type Days = { opens?: string; closes?: string; starts?: string; ends?: string };

function opportunity(status: Status, { opens, closes, starts, ends }: Days) {
  const on = (date: string | undefined) => (date ? { date } : null);
  return {
    status,
    applicationWindow: closes ? { opens: on(opens), closes: { date: closes } } : null,
    event: starts ? { starts: { date: starts }, ends: on(ends) } : null,
  };
}

/** `opens in 2`, `passed: closes`, or `discarded`. */
function say(status: Status, days: Days, now: string, timeZone = madrid) {
  const stands = standing(opportunity(status, days), new Date(now), timeZone);
  if (stands.is === 'ahead') return `${stands.next.name} in ${stands.next.daysLeft}`;
  return stands.is === 'passed' ? `passed: ${stands.last.name}` : stands.is;
}

test.each<[string, Status, Days, [day: string, said: string][]]>([
  [
    'pending, with a window: its opening, then its closing, and it passes when the window closes',
    'pending',
    both,
    [
      ['2027-03-08', 'opens in 2'],
      ['2027-03-10', 'opens in 0'],
      ['2027-03-11', 'closes in 9'],
      ['2027-03-20', 'closes in 0'],
      ['2027-03-21', 'passed: closes'],
    ],
  ],
  [
    'pending, only a window',
    'pending',
    window,
    [
      ['2027-03-08', 'opens in 2'],
      ['2027-03-11', 'closes in 9'],
      ['2027-03-21', 'passed: closes'],
    ],
  ],
  ['pending, a window with no opening', 'pending', { closes: '2027-03-20' }, [['2027-03-08', 'closes in 12']]],
  [
    'pending, a window that closes after the Event starts',
    'pending',
    { closes: '2027-04-02', starts: '2027-04-01' },
    [['2027-04-01', 'closes in 1']],
  ],
  [
    'pending, only an Event: its start, then its end, and it passes when the Event ends',
    'pending',
    event,
    [
      ['2027-03-31', 'starts in 1'],
      ['2027-04-01', 'starts in 0'],
      ['2027-04-02', 'ends in 1'],
      ['2027-04-03', 'ends in 0'],
      ['2027-04-04', 'passed: ends'],
    ],
  ],
  [
    'pending, an Event of one day',
    'pending',
    { starts: '2027-04-01' },
    [
      ['2027-04-01', 'starts in 0'],
      ['2027-04-02', 'passed: starts'],
    ],
  ],
  [
    'applied, with an Event: its start, then its end, even with the window still open',
    'applied',
    both,
    [
      ['2027-03-08', 'starts in 24'],
      ['2027-04-02', 'ends in 1'],
      ['2027-04-04', 'passed: ends'],
    ],
  ],
  [
    'applied, only a window: its opening, then its closing',
    'applied',
    window,
    [
      ['2027-03-08', 'opens in 2'],
      ['2027-03-11', 'closes in 9'],
      ['2027-03-21', 'passed: closes'],
    ],
  ],
  [
    'discarded: counts by nothing and never passes',
    'discarded',
    both,
    [
      ['2027-03-08', 'discarded'],
      ['2027-04-04', 'discarded'],
    ],
  ],
])('%s', (_, status, days, story) => {
  expect(story.map(([day]) => [day, say(status, days, `${day}T12:00:00Z`)])).toEqual(story);
});

test('on the one day that a window opens and closes, what is left is to be in time for the closing', () => {
  const oneDay = { opens: '2027-03-10', closes: '2027-03-10' };

  expect(say('pending', oneDay, '2027-03-09T12:00:00Z')).toBe('opens in 1');
  expect(say('pending', oneDay, '2027-03-10T12:00:00Z')).toBe('closes in 0');
});

test('a date without a time ends at 23:59 in the zone of the person', () => {
  const closing = { closes: '2027-03-20' };

  expect(say('pending', closing, '2027-03-20T22:58:59Z')).toBe('closes in 0');
  expect(say('pending', closing, '2027-03-20T22:59:00Z')).toBe('passed: closes');
  expect(say('pending', closing, '2027-03-20T22:59:00Z', 'America/New_York')).toBe('closes in 0');
  expect(say('pending', closing, '2027-03-21T03:59:00Z', 'America/New_York')).toBe('passed: closes');
});

test('the days left are those of the calendar, also when a clock change makes one shorter or longer', () => {
  // In Madrid the clocks go forward on 28 March and back on 31 October.
  expect(say('pending', { closes: '2027-03-29' }, '2027-03-27T22:30:00Z')).toBe('closes in 2');
  expect(say('pending', { closes: '2027-03-28' }, '2027-03-28T21:58:59Z')).toBe('closes in 0');
  expect(say('pending', { closes: '2027-03-28' }, '2027-03-28T21:59:00Z')).toBe('passed: closes');
  expect(say('pending', { closes: '2027-11-01' }, '2027-10-30T22:30:00Z')).toBe('closes in 1');
  expect(say('pending', { closes: '2027-10-31' }, '2027-10-31T22:58:59Z')).toBe('closes in 0');
  expect(say('pending', { closes: '2027-10-31' }, '2027-10-31T22:59:00Z')).toBe('passed: closes');
});

const urgent = (status: Status, days: Days, now: string) =>
  datesOf(opportunity(status, days), new Date(now), madrid).filter((date) => date.urgent).map(({ name }) => name);

test('only the closing date of a pending Opportunity is urgent, from a week before until it passes', () => {
  expect(urgent('pending', both, '2027-03-12T12:00:00Z')).toEqual([]);
  expect(urgent('pending', both, '2027-03-13T12:00:00Z')).toEqual(['closes']);
  expect(urgent('pending', both, '2027-03-20T12:00:00Z')).toEqual(['closes']);
  expect(urgent('pending', both, '2027-03-20T22:59:00Z')).toEqual([]);

  expect(urgent('applied', window, '2027-03-19T12:00:00Z')).toEqual([]);
  expect(urgent('discarded', window, '2027-03-19T12:00:00Z')).toEqual([]);
  expect(urgent('pending', event, '2027-04-01T12:00:00Z')).toEqual([]);
});

test('a week is seven days of the calendar, also with a clock change inside', () => {
  expect(urgent('pending', { closes: '2027-04-02' }, '2027-03-25T22:59:59Z')).toEqual([]);
  expect(urgent('pending', { closes: '2027-04-02' }, '2027-03-25T23:00:00Z')).toEqual(['closes']);
});

test('every date is there in order, each with its own days left', () => {
  const dates = datesOf(opportunity('pending', both), new Date('2027-03-15T12:00:00Z'), madrid);

  expect(dates.map(({ name, day, daysLeft, passed }) => [name, day, daysLeft, passed])).toEqual([
    ['opens', '2027-03-10', -5, true],
    ['closes', '2027-03-20', 5, false],
    ['starts', '2027-04-01', 17, false],
    ['ends', '2027-04-03', 19, false],
  ]);
});

test.each<[string, Status, Days, [day: string, asked: boolean][]]>([
  [
    'pending, once its window has closed and until its Event ends',
    'pending',
    both,
    [
      ['2027-03-20', false],
      ['2027-03-21', true],
      ['2027-04-02', true],
      ['2027-04-04', false],
    ],
  ],
  ['a window that closes after the Event is over', 'pending', { closes: '2027-04-05', starts: '2027-04-01' }, [['2027-04-03', false], ['2027-04-06', false]]],
  ['only a window', 'pending', window, [['2027-03-21', false]]],
  ['only an Event', 'pending', event, [['2027-03-21', false], ['2027-04-04', false]]],
  ['already applied', 'applied', both, [['2027-03-21', false]]],
  ['discarded', 'discarded', both, [['2027-03-21', false]]],
])('"Did you apply?" is asked while it could still matter: %s', (_, status, days, story) => {
  const asked = (day: string) => asksIfApplied(opportunity(status, days), new Date(`${day}T12:00:00Z`), madrid);
  expect(story.map(([day]) => [day, asked(day)])).toEqual(story);
});

test('an Event is ahead until it ends, whatever the Status', () => {
  const ahead = (days: Days, day: string) => eventAhead(opportunity('discarded', days), new Date(`${day}T12:00:00Z`), madrid);

  expect(ahead(both, '2027-03-08')).toBe(true);
  expect(ahead(both, '2027-04-03')).toBe(true);
  expect(ahead(both, '2027-04-04')).toBe(false);
  expect(ahead(window, '2027-03-08')).toBe(false);
});

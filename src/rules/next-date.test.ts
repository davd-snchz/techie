import { expect, test } from 'vitest';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { asksIfApplied, datesOf, datesWritten, eventAhead, inLastWeek, standing } from './next-date';
import type { ExactDate, Status } from './opportunity';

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

test('a date without a time never outlasts its day, also when the clocks skip its last hour', () => {
  // In Nuuk the clocks go from 23:00 of the 27th to 00:00 of the 28th, at 01:00Z.
  const nuuk = 'America/Nuuk';
  expect(say('pending', { closes: '2027-03-27' }, '2027-03-28T00:58:59Z', nuuk)).toBe('closes in 0');
  expect(say('pending', { closes: '2027-03-27' }, '2027-03-28T01:30:00Z', nuuk)).toBe('passed: closes');
  expect(say('pending', { closes: '2027-03-28' }, '2027-03-28T01:30:00Z', nuuk)).toBe('closes in 0');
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

const aoe = 'Etc/GMT+12';
const at = (date: string, time: string, timeZone: string) => ({ date, time, timeZone });
const closing = (closes: ExactDate, opens: ExactDate | null = null, status: Status = 'pending') => ({ status, applicationWindow: { opens, closes }, event: null });
const taking = (starts: ExactDate, ends: ExactDate | null = null) => ({ status: 'pending' as const, applicationWindow: null, event: { starts, ends } });

/** `name day time` of each date, with a `*` if it is urgent, as a person in that zone sees them. */
const seenFrom = (timeZone: string, dated: Parameters<typeof datesOf>[0], now = '2027-03-06T20:00:00Z') =>
  datesOf(dated, new Date(now), timeZone).map(({ name, day, time, urgent }) => `${name} ${day} ${time}${urgent ? ' *' : ''}`);

test.each([
  ['Anywhere on Earth is the last place where a day ends', at('2027-03-20', '23:59', aoe), '2027-03-21', '12:59'],
  ['a night in New York is already the next day', at('2027-03-10', '20:00', 'America/New_York'), '2027-03-11', '02:00'],
  ['a morning in Tokyo is still the day before', at('2027-03-10', '07:30', 'Asia/Tokyo'), '2027-03-09', '23:30'],
  ['New Year comes first to Auckland', at('2028-01-01', '09:00', 'Pacific/Auckland'), '2027-12-31', '21:00'],
  // From 14 to 28 March, New York has changed its clocks and Madrid has not.
  ['two weeks a year New York is only five hours away', at('2027-03-20', '18:00', 'America/New_York'), '2027-03-20', '23:00'],
  ['and then six again', at('2027-03-29', '18:00', 'America/New_York'), '2027-03-30', '00:00'],
  ['when the clocks go back, a time that comes round twice is the second one', at('2027-11-07', '01:30', 'America/New_York'), '2027-11-07', '07:30'],
])('with a time, a date is converted to the zone of the person: %s', (_, date, day, time) => {
  const [closes] = datesOf(closing(date), new Date('2027-03-06T20:00:00Z'), madrid);

  expect(closes).toMatchObject({ day, time, source: date });
});

test('what is already in the zone of the person has nothing to be converted from', () => {
  const now = new Date('2027-03-06T20:00:00Z');

  expect(datesOf(closing(at('2027-03-20', '14:00', madrid)), now, madrid)).toMatchObject([{ day: '2027-03-20', time: '14:00', source: null }]);
  expect(datesOf(closing({ date: '2027-03-20' }), now, madrid)).toMatchObject([{ day: '2027-03-20', time: null, source: null }]);
  // One zone with two names.
  expect(datesOf(closing(at('2027-03-20', '14:00', 'Asia/Kolkata')), now, 'Asia/Calcutta')).toMatchObject([{ time: '14:00', source: null }]);
});

test('another zone moves the dates without a time, and leaves the moment of the others as it was', () => {
  const dated = closing(at('2027-03-20', '23:59', aoe), { date: '2027-03-10' });
  const moments = (timeZone: string) => datesOf(dated, new Date('2027-03-06T20:00:00Z'), timeZone).map(({ moment }) => moment.toISOString());

  expect(moments(madrid)).toEqual(['2027-03-10T22:59:00.000Z', '2027-03-21T11:59:00.000Z']);
  expect(moments('America/New_York')).toEqual(['2027-03-11T04:59:00.000Z', '2027-03-21T11:59:00.000Z']);
  expect(seenFrom('America/New_York', dated)).toEqual(['opens 2027-03-10 null', 'closes 2027-03-21 07:59']);
});

const next = (dated: Parameters<typeof standing>[0], now: string, timeZone = madrid) => {
  const stands = standing(dated, new Date(now), timeZone);
  if (stands.is === 'ahead') return `${stands.next.name} in ${stands.next.daysLeft}`;
  return stands.is === 'passed' ? `passed: ${stands.last.name}` : stands.is;
};

test('a date with a time passes at that moment, wherever the person is', () => {
  const dated = closing(at('2027-03-20', '23:59', aoe));

  for (const timeZone of [madrid, 'America/New_York', 'Pacific/Kiritimati']) {
    expect(next(dated, '2027-03-21T11:58:59Z', timeZone)).toBe('closes in 0');
    expect(next(dated, '2027-03-21T11:59:00Z', timeZone)).toBe('passed: closes');
  }
});

test('the days left, and a week before being urgent, are counted to the day it is for the person', () => {
  const dated = closing(at('2027-03-20', '23:59', aoe));

  expect(next(dated, '2027-03-20T12:00:00Z')).toBe('closes in 1');
  expect(seenFrom(madrid, dated, '2027-03-13T22:59:59Z')).toEqual(['closes 2027-03-21 12:59']);
  expect(seenFrom(madrid, dated, '2027-03-13T23:00:00Z')).toEqual(['closes 2027-03-21 12:59 *']);
  expect(seenFrom(madrid, dated, '2027-03-21T11:59:00Z')).toEqual(['closes 2027-03-21 12:59']);
});

test('a window that opens and closes on one day is open from its hour of opening', () => {
  const dated = closing(at('2027-03-10', '18:00', madrid), at('2027-03-10', '09:00', madrid));

  expect(next(dated, '2027-03-10T07:59:00Z')).toBe('opens in 0');
  expect(next(dated, '2027-03-10T08:00:00Z')).toBe('closes in 0');
  expect(next(dated, '2027-03-10T17:00:00Z')).toBe('passed: closes');
});

test('an opening without a time does not outlast a closing with one', () => {
  const dated = closing(at('2027-03-10', '14:00', madrid), { date: '2027-03-10' });

  expect(next(dated, '2027-03-09T12:00:00Z')).toBe('opens in 1');
  expect(next(dated, '2027-03-10T12:59:00Z')).toBe('closes in 0');
  expect(next(dated, '2027-03-10T13:00:00Z')).toBe('passed: closes');
});

test('an Event that starts at an hour and has no end is under way until that day ends where it takes place', () => {
  const dated = taking(at('2027-03-10', '14:00', 'America/New_York'));

  expect(next(dated, '2027-03-10T18:59:00Z')).toBe('starts in 0');
  expect(next(dated, '2027-03-10T19:00:00Z')).toBe('ends in 1');
  expect(next(dated, '2027-03-11T04:58:59Z')).toBe('ends in 0');
  expect(next(dated, '2027-03-11T04:59:00Z')).toBe('passed: ends');
  // Nobody wrote an end, so it is not one of its dates.
  expect(seenFrom(madrid, dated)).toEqual(['starts 2027-03-10 20:00']);
});

test('an Event with no end that starts in the hour that the clocks skip lasts the day when it does start', () => {
  const nuuk = 'America/Nuuk';
  const evening = taking(at('2027-03-27', '18:00', nuuk));
  expect(next(evening, '2027-03-28T00:58:59Z', nuuk)).toBe('ends in 0');
  expect(next(evening, '2027-03-28T01:30:00Z', nuuk)).toBe('passed: ends');
  // 23:30 does not exist, so it is 00:30 of the 28th.
  const skipped = taking(at('2027-03-27', '23:30', nuuk));
  expect(next(skipped, '2027-03-28T01:15:00Z', nuuk)).toBe('starts in 0');
  expect(next(skipped, '2027-03-28T12:00:00Z', nuuk)).toBe('ends in 0');
});

test('an Event with both hours is under way between them', () => {
  const dated = taking(at('2027-03-10', '10:00', madrid), at('2027-03-10', '14:00', madrid));

  expect(next(dated, '2027-03-10T08:59:00Z')).toBe('starts in 0');
  expect(next(dated, '2027-03-10T09:00:00Z')).toBe('ends in 0');
  expect(next(dated, '2027-03-10T13:00:00Z')).toBe('passed: ends');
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

test('an Event of one day that starts at an hour is ahead until that day ends', () => {
  const dated = { ...taking(at('2027-03-10', '14:00', madrid)), applicationWindow: { opens: null, closes: { date: '2027-03-08' } } };
  const said = (now: string) => [eventAhead(dated, new Date(now), madrid), asksIfApplied(dated, new Date(now), madrid)];

  expect(said('2027-03-10T14:00:00Z')).toEqual([true, true]);
  expect(said('2027-03-10T22:59:00Z')).toEqual([false, false]);
});

test('an Event that starts on a day and ends at an hour of it is over at that hour', () => {
  const dated = taking({ date: '2027-03-10' }, at('2027-03-10', '14:00', madrid));

  expect(eventAhead(dated, new Date('2027-03-10T12:59:00Z'), madrid)).toBe(true);
  expect(eventAhead(dated, new Date('2027-03-10T13:00:00Z'), madrid)).toBe(false);
});

test('of something half written, a date whose time is not finished is still a day', () => {
  const closes = (time: string) => ({ status: 'pending' as const, applicationWindow: { opens: { date: '' }, closes: { date: '2027-03-20', time, timeZone: aoe } }, event: null });
  const written = (time: string) =>
    datesWritten(closes(time), new Date('2027-03-06T20:00:00Z'), madrid).map((date) => [date.name, date.day, date.time]);

  expect(written('')).toEqual([['closes', '2027-03-20', null]]);
  expect(written('23:59')).toEqual([['closes', '2027-03-21', '12:59']]);
});

test('the last week is as long as the brand says', () => {
  const days = tokens.time.week['max-days'].$value;
  expect([days, days + 1].map(inLastWeek)).toEqual([true, false]);
});

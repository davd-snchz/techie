import { expect, test } from 'vitest';
import { dayLater, marksOn, monthLater, monthToOpen, sameDayLater, weeksOf } from './calendar';
import { datesWritten } from './next-date';
import type { OpportunityDraft, Status } from './opportunity';

const madrid = 'Europe/Madrid';
const today = '2027-03-06';
const now = new Date('2027-03-06T20:00:00Z');
const on = (date: string) => ({ date });

/** The marks of each day that has any, for what has been written of an Opportunity. */
function marks(draft: Pick<OpportunityDraft, 'applicationWindow' | 'event'>, days: string[], status: Status = 'pending') {
  const dates = datesWritten({ ...draft, status }, now, madrid);
  return Object.fromEntries(days.map((day) => [day.slice(5), marksOn(day, dates, today).join(' ')]).filter(([, found]) => found));
}

test('a month is whole weeks that start on Monday', () => {
  const weeks = weeksOf('2027-05');
  expect(weeks[0]).toEqual([null, null, null, null, null, '2027-05-01', '2027-05-02']);
  expect(weeks.at(-1)).toEqual(['2027-05-31', null, null, null, null, null, null]);
  expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  expect(weeksOf('2027-02')).toHaveLength(4);
  expect(weeksOf('2028-02').flat()).toContain('2028-02-29');
});

test('moving over the calendar crosses months and years', () => {
  expect(dayLater('2027-03-28', 7)).toBe('2027-04-04');
  expect(dayLater('2027-01-01', -1)).toBe('2026-12-31');
  expect(monthLater('2027-12', 1)).toBe('2028-01');
  expect(monthLater('2027-01', -13)).toBe('2025-12');
  expect(sameDayLater('2027-01-31', 1)).toBe('2027-02-28');
  expect(sameDayLater('2028-02-29', -12)).toBe('2027-02-28');
  expect(sameDayLater('2027-03-06', 12)).toBe('2028-03-06');
});

test('an Application Window is a band from its opening to its closing', () => {
  const applicationWindow = { opens: on('2027-03-20'), closes: on('2027-03-23') };
  expect(marks({ applicationWindow, event: null }, ['2027-03-19', '2027-03-20', '2027-03-21', '2027-03-22', '2027-03-23', '2027-03-24'])).toEqual({
    '03-20': 'window opens',
    '03-21': 'window',
    '03-22': 'window',
    '03-23': 'window closes',
  });
});

test('without an opening date it is open from today, and nothing says since when once it has closed', () => {
  const closing = (date: string) => ({ applicationWindow: { opens: null, closes: on(date) }, event: null });
  expect(marks(closing('2027-03-08'), ['2027-03-05', '2027-03-06', '2027-03-07', '2027-03-08'])).toEqual({
    '03-06': 'window',
    '03-07': 'window',
    '03-08': 'window closes urgent',
  });
  expect(marks(closing('2027-03-04'), ['2027-03-03', '2027-03-04', '2027-03-05'])).toEqual({ '03-04': 'window closes' });
});

test('only a pending closing date in its last week is urgent', () => {
  const near = { applicationWindow: { opens: null, closes: on('2027-03-13') }, event: { starts: on('2027-03-13'), ends: null } };
  expect(marks(near, ['2027-03-13'])).toEqual({ '03-13': 'window closes urgent event starts' });
  expect(marks(near, ['2027-03-13'], 'applied')).toEqual({ '03-13': 'window closes event starts' });
});

test('each day of an Event is marked, and one without an end lasts a day', () => {
  const days = ['2027-04-01', '2027-04-02', '2027-04-03', '2027-04-04'];
  expect(marks({ applicationWindow: null, event: { starts: on('2027-04-01'), ends: on('2027-04-03') } }, days)).toEqual({
    '04-01': 'event starts',
    '04-02': 'event',
    '04-03': 'event ends',
  });
  expect(marks({ applicationWindow: null, event: { starts: on('2027-04-02'), ends: null } }, days)).toEqual({ '04-02': 'event starts' });
});

test('what is half written is drawn as far as it goes', () => {
  const days = ['2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12'];
  expect(marks({ applicationWindow: { opens: on('2027-03-10'), closes: null }, event: { starts: null, ends: on('2027-03-12') } }, days)).toEqual({
    '03-10': 'window opens',
    '03-12': 'event ends',
  });
  expect(marks({ applicationWindow: { opens: on('2027-03-12'), closes: on('2027-03-10') }, event: null }, days)).toEqual({
    '03-10': 'window closes urgent',
    '03-12': 'window opens',
  });
  expect(marks({ applicationWindow: { opens: on('unfinished'), closes: on('2027-02-30') }, event: null }, days)).toEqual({});
});

test('it opens on the month of the Next Date, or of the last one if it has passed', () => {
  const opportunity = { applicationWindow: { opens: null, closes: on('2027-04-02') }, event: { starts: on('2027-06-10'), ends: null } };
  const month = (status: Status, at = now) => monthToOpen({ ...opportunity, status }, at, madrid);
  expect(month('pending')).toBe('2027-04');
  expect(month('applied')).toBe('2027-06');
  expect(month('discarded')).toBe('2027-04');
  expect(month('pending', new Date('2027-05-01T10:00:00Z'))).toBe('2027-04');
});

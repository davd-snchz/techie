import { expect, test } from 'vitest';
import type { OpportunityDraft, Status } from './opportunity';
import { warningsAbout } from './warnings';

const madrid = 'Europe/Madrid';
/** Saturday 6 March 2027, at 21:00 in Madrid. */
const now = new Date('2027-03-06T20:00:00Z');

type Days = { opens?: string; closes?: string; starts?: string; ends?: string };

function draft({ opens, closes, starts, ends }: Days, more: Partial<OpportunityDraft> = {}): OpportunityDraft {
  const on = (date: string | undefined) => (date ? { date } : null);
  return {
    title: '',
    applicationWindow: opens || closes ? { opens: on(opens), closes: on(closes) } : null,
    event: starts || ends ? { starts: on(starts), ends: on(ends) } : null,
    ...more,
  };
}

/** Every warning as `field: code`. */
const say = (days: Days, status: Status = 'pending', timeZone = madrid) =>
  warningsAbout({ ...draft(days), status }, { now, timeZone }).map(({ field, code }) => `${field}: ${code}`);

const moved = (days: Days) =>
  warningsAbout(draft(days), { now, timeZone: madrid }).flatMap((warning) => (warning.code === 'date-passed' ? [warning.moved] : []));

test('nothing is said of dates that are near and in order', () => {
  expect(say({})).toEqual([]);
  expect(say({ opens: '2027-03-10', closes: '2027-03-20', starts: '2027-04-01', ends: '2027-04-03' })).toEqual([]);
});

test('a part whose last date has passed is said at that date', () => {
  expect(say({ closes: '2027-03-05' })).toEqual(['closes: date-passed']);
  expect(say({ starts: '2027-03-05' })).toEqual(['starts: date-passed']);
  expect(say({ starts: '2027-03-01', ends: '2027-03-05' })).toEqual(['ends: date-passed']);
  expect(say({ closes: '2027-02-05', starts: '2027-03-01' })).toEqual(['closes: date-passed', 'starts: date-passed']);
});

test('a date without a time has not passed until its day ends for the person', () => {
  expect(say({ closes: '2027-03-06' })).toEqual([]);
  expect(say({ closes: '2027-03-06' }, 'pending', 'Asia/Tokyo')).toEqual(['closes: date-passed']);
});

test('what is open or under way has not passed', () => {
  expect(say({ opens: '2027-03-01', closes: '2027-03-20' })).toEqual([]);
  expect(say({ starts: '2027-03-01', ends: '2027-03-20' })).toEqual([]);
});

test('a window that has closed is as expected once applied, but an Event that is over is still said', () => {
  expect(say({ closes: '2027-03-01', starts: '2027-04-01' }, 'applied')).toEqual([]);
  expect(say({ closes: '2027-03-01' }, 'applied')).toEqual([]);
  expect(say({ closes: '2027-02-01', starts: '2027-03-01' }, 'applied')).toEqual(['starts: date-passed']);
});

test('a date that has passed comes with the next year it is still ahead', () => {
  expect(moved({ closes: '2027-03-05' })).toEqual([{ closes: '2028-03-05' }]);
  expect(moved({ closes: '2026-04-20' })).toEqual([{ closes: '2027-04-20' }]);
  expect(moved({ closes: '2024-04-20' })).toEqual([{ closes: '2027-04-20' }]);
  expect(moved({ starts: '2024-02-29' })).toEqual([{ starts: '2028-02-29' }]);
  expect(moved({ starts: '2026-03-06' })).toEqual([{ starts: '2027-03-06' }]);
});

test('the date that begins the part moves with it, unless they are in the wrong order', () => {
  expect(moved({ opens: '2025-12-20', closes: '2026-04-10' })).toEqual([{ opens: '2026-12-20', closes: '2027-04-10' }]);
  expect(moved({ starts: '2026-04-10', ends: '2026-04-12' })).toEqual([{ starts: '2027-04-10', ends: '2027-04-12' }]);
  expect(moved({ opens: '2027-03-01', closes: '2026-04-10' })).toEqual([{ closes: '2027-04-10' }]);
});

test('a window that closes after the Event starts', () => {
  expect(say({ closes: '2027-04-02', starts: '2027-04-01' })).toEqual(['closes: closes-after-start']);
  expect(say({ closes: '2027-04-01', starts: '2027-04-01' })).toEqual([]);
});

test('a date more than a year and a half away is said once for each part, at the first one', () => {
  expect(say({ closes: '2028-09-06' })).toEqual([]);
  expect(say({ closes: '2028-09-07' })).toEqual(['closes: far-away']);
  expect(say({ opens: '2028-10-01', closes: '2028-11-01', starts: '2027-04-01', ends: '2072-04-02' })).toEqual([
    'closes: closes-after-start',
    'opens: far-away',
    'ends: far-away',
  ]);
});

test('what is half written or wrong is not judged', () => {
  expect(say({ opens: '2027-03-01' })).toEqual([]);
  expect(say({ closes: '2027-02-30', starts: 'unfinished' })).toEqual([]);
});

test('a possible duplicate is said where they are the same, after the dates and with the other one', () => {
  const other = { id: 'aurora', title: 'Beca Aurora', status: 'discarded', link: 'https://example.com/aurora', ...datesOnly('2027-03-01') } as const;
  const about = (more: Partial<OpportunityDraft>) => warningsAbout(draft({ closes: '2027-03-01' }, more), { others: [other], now, timeZone: madrid });

  expect(about({ link: 'https://example.com/aurora' })).toEqual([
    { field: 'closes', code: 'date-passed', moved: { closes: '2028-03-01' } },
    { field: 'link', code: 'possible-duplicate', other },
  ]);
  expect(about({ title: 'Beca Aurora' })).toMatchObject([{ code: 'date-passed' }, { field: 'title', code: 'possible-duplicate', other }]);
  expect(about({ title: 'Beca Boreal' })).toHaveLength(1);
});

const datesOnly = (closes: string) => ({ applicationWindow: { opens: null, closes: { date: closes } }, event: null });

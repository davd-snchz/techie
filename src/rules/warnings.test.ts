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

test('once applied, a window that has closed is as expected only while its Event is ahead', () => {
  expect(say({ closes: '2027-03-01', starts: '2027-04-01' }, 'applied')).toEqual([]);
  expect(say({ closes: '2027-03-01', starts: '2027-03-01', ends: '2027-03-20' }, 'applied')).toEqual([]);
  expect(say({ closes: '2027-03-01' }, 'applied')).toEqual(['closes: date-passed']);
  expect(say({ closes: '2027-02-01', starts: '2027-03-01' }, 'applied')).toEqual(['closes: date-passed', 'starts: date-passed']);
});

test('a date that has passed comes with the next year it is still ahead', () => {
  expect(moved({ closes: '2027-03-05' })).toEqual([{ closes: '2028-03-05' }]);
  expect(moved({ closes: '2026-04-20' })).toEqual([{ closes: '2027-04-20' }]);
  expect(moved({ closes: '2024-04-20' })).toEqual([{ closes: '2027-04-20' }]);
  expect(moved({ starts: '2024-02-29' })).toEqual([{ starts: '2028-02-29' }]);
  expect(moved({ starts: '2026-03-06' })).toEqual([{ starts: '2027-03-06' }]);
});

test('29 February moves to the last day of a shorter February', () => {
  const about = warningsAbout(draft({ closes: '2028-02-29' }), { now: new Date('2028-03-06T20:00:00Z'), timeZone: madrid });
  expect(about).toEqual([{ field: 'closes', code: 'date-passed', moved: { closes: '2029-02-28' } }]);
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
  const other = { id: 'aurora', title: 'Beca Aurora', status: 'discarded', textFromFeed: false, link: 'https://example.com/aurora', ...datesOnly('2027-03-01') } as const;
  const about = (more: Partial<OpportunityDraft>) => warningsAbout(draft({ closes: '2027-03-01' }, more), { others: [other], now, timeZone: madrid });

  expect(about({ link: 'https://example.com/aurora' })).toEqual([
    { field: 'closes', code: 'date-passed', moved: { closes: '2028-03-01' } },
    { field: 'link', code: 'possible-duplicate', other },
  ]);
  expect(about({ title: 'Beca Aurora' })).toMatchObject([{ code: 'date-passed' }, { field: 'title', code: 'possible-duplicate', other }]);
  expect(about({ title: 'Beca Boreal' })).toHaveLength(1);
});

const datesOnly = (closes: string) => ({ applicationWindow: { opens: null, closes: { date: closes } }, event: null });

test('a date with a time has passed at its moment, wherever the person is', () => {
  const closing = (time: string, timeZone: string) =>
    codes({ applicationWindow: { opens: null, closes: { date: '2027-03-06', time, timeZone } }, event: null });
  expect(closing('15:00', 'America/New_York')).toEqual(['closes: date-passed']);
  expect(closing('15:01', 'America/New_York')).toEqual([]);
});

test('an Event that starts at an hour and has no end lasts that whole day', () => {
  const starting = (date: string) => codes({ applicationWindow: null, event: { starts: { date, time: '09:00', timeZone: madrid }, ends: null } });
  expect(starting('2027-03-06')).toEqual([]);
  expect(starting('2027-03-05')).toEqual(['starts: date-passed']);
});

test('on the same day, only two times can tell that a window closes after the Event starts', () => {
  const day = '2027-04-01';
  const on = (closes: string | null, starts: string | null) => {
    const at = (time: string | null) => (time ? { date: day, time, timeZone: madrid } : { date: day });
    return codes({ applicationWindow: { opens: null, closes: at(closes) }, event: { starts: at(starts), ends: null } });
  };
  expect(on('10:00', '09:00')).toEqual(['closes: closes-after-start']);
  expect(on('09:00', '09:00')).toEqual([]);
  expect(on(null, '09:00')).toEqual([]);
  expect(on('10:00', null)).toEqual([]);
});

test('what moves is the day as it was written, and the opening of the same day goes with it', () => {
  const closes = { date: '2026-04-10', time: '23:59', timeZone: 'Etc/GMT+12' };
  const about = warningsAbout(draft({}, { applicationWindow: { opens: { date: '2026-04-10' }, closes: { ...closes, time: '14:00' } } }), { now, timeZone: madrid });
  expect(about).toEqual([{ field: 'closes', code: 'date-passed', moved: { opens: '2027-04-10', closes: '2027-04-10' } }]);
  expect(warningsAbout(draft({}, { applicationWindow: { opens: null, closes } }), { now, timeZone: madrid })).toEqual([
    { field: 'closes', code: 'date-passed', moved: { closes: '2027-04-10' } },
  ]);
});

const codes = (dates: Pick<OpportunityDraft, 'applicationWindow' | 'event'>) =>
  warningsAbout({ title: '', ...dates }, { now, timeZone: madrid }).map(({ field, code }) => `${field}: ${code}`);

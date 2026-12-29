import { expect, test } from 'vitest';
import { readOpportunity, type DraftDate, type OpportunityDraft } from './opportunity';

const window = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } };
const event = { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } };

const madrid = 'Europe/Madrid';
const read = (draft: Partial<OpportunityDraft>, timeZone = madrid) =>
  readOpportunity({ title: 'Hack the North', applicationWindow: null, event: null, ...draft }, timeZone);

function problems(draft: Partial<OpportunityDraft>, timeZone = madrid) {
  const result = read(draft, timeZone);
  return result.is === 'wrong' ? result.problems.map(({ field, code }) => `${field}: ${code}`) : [];
}

test('a title and one date are enough', () => {
  expect(read({ applicationWindow: { opens: null, closes: { date: '2027-03-20' } } })).toEqual({
    is: 'right',
    opportunity: { title: 'Hack the North', applicationWindow: { opens: null, closes: { date: '2027-03-20' } }, event: null },
  });
  expect(read({ event: { starts: { date: '2027-04-01' }, ends: null } })).toEqual({
    is: 'right',
    opportunity: { title: 'Hack the North', applicationWindow: null, event: { starts: { date: '2027-04-01' }, ends: null } },
  });
});

test('the title is kept as it is read, without blanks around it or unseen controls', () => {
  expect(read({ title: '  Beca\n  «Año\u0000 próximo» 👩‍🚀 ', event })).toMatchObject({ opportunity: { title: 'Beca «Año próximo» 👩‍🚀' } });
});

test.each(['', '   ', '\u200b'])('a title that nobody can see is missing: "%s"', (title) => {
  expect(problems({ title, event })).toEqual(['title: title-missing']);
});

test('a title has up to 120 characters, as a person counts them', () => {
  expect(problems({ title: '🚀'.repeat(120), event })).toEqual([]);
  expect(problems({ title: 'a'.repeat(121), event })).toEqual(['title: title-too-long']);
});

test('without an Application Window or an Event there is nothing to keep track of', () => {
  expect(problems({})).toEqual(['dates: dates-missing']);
});

test('a part needs its required date', () => {
  expect(problems({ applicationWindow: { opens: { date: '2027-03-10' }, closes: null } })).toEqual(['closes: closing-missing']);
  expect(problems({ event: { starts: null, ends: { date: '2027-04-03' } } })).toEqual(['starts: start-missing']);
});

test('nothing closes before it opens, or ends before it starts', () => {
  expect(problems({ applicationWindow: { ...window, closes: { date: '2027-03-09' } } })).toEqual(['closes: closes-before-opening']);
  expect(problems({ event: { ...event, ends: { date: '2027-03-31' } } })).toEqual(['ends: ends-before-starting']);

  const oneDay = { date: '2027-03-10' };
  expect(problems({ applicationWindow: { opens: oneDay, closes: oneDay }, event: { starts: oneDay, ends: oneDay } })).toEqual([]);
});

test('a window may close after the Event starts', () => {
  expect(problems({ applicationWindow: { opens: null, closes: { date: '2027-04-02' } }, event })).toEqual([]);
});

test.each(['2027-02-29', '2027-13-01', '27-03-06', '0027-03-06', '20270-03-06', '6/3/2027', 'tomorrow'])('"%s" is not a date', (date) => {
  expect(problems({ applicationWindow: { opens: { date }, closes: { date: '2027-03-20' } } })).toEqual(['opens: not-a-date']);
  expect(problems({ event: { starts: { date }, ends: { date } } })).toEqual(['starts: not-a-date', 'ends: not-a-date']);
});

test('every problem is said at once, in the order of the form', () => {
  expect(
    problems({ title: '', applicationWindow: { ...window, closes: null }, event: { ...event, ends: { date: '2027-03-01' } } }),
  ).toEqual(['title: title-missing', 'closes: closing-missing', 'ends: ends-before-starting']);
});

const closing = (closes: DraftDate, opens: DraftDate | null = null) => ({ applicationWindow: { opens, closes } });
const taking = (starts: DraftDate, ends: DraftDate) => ({ event: { starts, ends } });

test('a time is kept with its zone, which is the one of the person if no other is given', () => {
  const kept = (closes: DraftDate) => {
    const result = read(closing(closes));
    return result.is === 'right' ? result.opportunity.applicationWindow?.closes : result.problems;
  };

  expect(kept({ date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' })).toEqual({ date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' });
  expect(kept({ date: '2027-03-20', time: '14:00' })).toEqual({ date: '2027-03-20', time: '14:00', timeZone: madrid });
  expect(kept({ date: '2027-03-20', timeZone: 'Asia/Tokyo' })).toEqual({ date: '2027-03-20' });
});

test.each(['', '24:00', '9:30', '14:60', '2pm', 'unfinished'])('"%s" is not a time', (time) => {
  expect(problems(closing({ date: '2027-03-20', time, timeZone: madrid }))).toEqual(['closes: not-a-time']);
});

test.each(['', 'Mars/Olympus_Mons', '+02:00'])('"%s" is not a time zone', (timeZone) => {
  expect(problems(closing({ date: '2027-03-20', time: '14:00', timeZone }))).toEqual(['closes: not-a-time-zone']);
});

test('a date says everything that is wrong with it', () => {
  expect(problems(closing({ date: '', time: '', timeZone: 'nowhere' }))).toEqual(['closes: not-a-date', 'closes: not-a-time', 'closes: not-a-time-zone']);
});

test('with a time in both, the order is that of the moments and not that of the days', () => {
  const madridMorning = { date: '2027-03-10', time: '09:00', timeZone: madrid };

  expect(problems(closing({ ...madridMorning, time: '08:59' }, madridMorning))).toEqual(['closes: closes-before-opening']);
  expect(problems(closing(madridMorning, madridMorning))).toEqual([]);
  // In Tokyo it is already 17:00 when it is 09:00 in Madrid.
  expect(problems(taking(madridMorning, { date: '2027-03-10', time: '16:00', timeZone: 'Asia/Tokyo' }))).toEqual(['ends: ends-before-starting']);
  // It ends the day before in the calendar of New York, and two hours later in truth.
  expect(problems(taking({ date: '2027-03-11', time: '03:00', timeZone: madrid }, { date: '2027-03-10', time: '23:00', timeZone: 'America/New_York' }))).toEqual([]);
});

test('a date without a time is any hour of its day, in the zone of the person', () => {
  const day = { date: '2027-03-10' };
  const sameDay = { date: '2027-03-10', time: '09:00', timeZone: madrid };
  // For somebody in Madrid, it is already 02:00 on the 11th.
  const newYorkNight = { date: '2027-03-10', time: '20:00', timeZone: 'America/New_York' };

  expect(problems(closing(sameDay, day))).toEqual([]);
  expect(problems(closing(day, sameDay))).toEqual([]);
  expect(problems(closing(day, newYorkNight))).toEqual(['closes: closes-before-opening']);
  expect(problems(closing(day, newYorkNight), 'America/New_York')).toEqual([]);
  expect(problems(closing(newYorkNight, { date: '2027-03-11' }))).toEqual([]);
});

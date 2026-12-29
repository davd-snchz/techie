import { expect, test } from 'vitest';
import { readOpportunity, type DraftDate, type OpportunityDraft } from './opportunity';

const window = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } };
const event = { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } };

const madrid = 'Europe/Madrid';
const read = (draft: Partial<OpportunityDraft>, timeZone = madrid) =>
  readOpportunity({ title: 'Hack the North', applicationWindow: null, event: null, ...draft }, timeZone);
const nothingElse = { link: null, category: null, mode: null, place: null, description: null };

function problems(draft: Partial<OpportunityDraft>, timeZone = madrid) {
  const result = read(draft, timeZone);
  return result.is === 'wrong' ? result.problems.map(({ field, code }) => `${field}: ${code}`) : [];
}

test('a title and one date are enough', () => {
  expect(read({ applicationWindow: { opens: null, closes: { date: '2027-03-20' } } })).toEqual({
    is: 'right',
    opportunity: { title: 'Hack the North', applicationWindow: { opens: null, closes: { date: '2027-03-20' } }, event: null, ...nothingElse },
  });
  expect(read({ event: { starts: { date: '2027-04-01' }, ends: null } })).toEqual({
    is: 'right',
    opportunity: { title: 'Hack the North', applicationWindow: null, event: { starts: { date: '2027-04-01' }, ends: null }, ...nothingElse },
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
    problems({ title: '', applicationWindow: { ...window, closes: null }, event: { ...event, ends: { date: '2027-03-01' } }, link: 'example.com' }),
  ).toEqual(['title: title-missing', 'closes: closing-missing', 'ends: ends-before-starting', 'link: not-a-link']);
});

test('the remaining fields are kept as they are read', () => {
  const link = 'https://example.com/aurora?year=2027#apply';
  expect(read({ event, link: ` ${link}\n`, category: 'talk', mode: 'both', place: ' Sala  Verdi,\nMadrid ', description: '\r\nBring:\r\n\r\n  a laptop\u0000\t👩‍🚀 \n' })).toMatchObject({
    opportunity: { link, category: 'talk', mode: 'both', place: 'Sala Verdi, Madrid', description: 'Bring:\n\n  a laptop\t👩‍🚀' },
  });
});

test('a remaining field with nothing to see is not there', () => {
  expect(read({ event, link: ' ', category: '', mode: '', place: '\u200b', description: ' \n ' })).toMatchObject({ opportunity: nothingElse });
});

test.each(['http://example.com', 'HTTPS://example.com', 'https://xn--espaa-rta.es/becas', 'http://localhost:3000/a b'])('"%s" is a link', (link) => {
  expect(problems({ event, link })).toEqual([]);
});

test.each(['example.com', 'javascript:alert(1)', 'java\nscript:alert(1)', 'ftp://example.com', 'mailto:ada@example.com', 'https:example.com', 'https://', '//example.com', 'data:text/html,https://example.com'])(
  '"%s" is not a link',
  (link) => {
    expect(problems({ event, link })).toEqual(['link: not-a-link']);
  },
);

test('a description has up to 2,000 characters, as a person counts them', () => {
  expect(problems({ event, description: `${'🚀'.repeat(1998)}\r\n🚀` })).toEqual([]);
  expect(problems({ event, description: 'a'.repeat(2001) })).toEqual(['description: description-too-long']);
});

test('a place has up to 200 characters, and a link up to 2,000', () => {
  const link = 'https://example.com/';
  expect(problems({ event, place: '🚀'.repeat(200), link: link.padEnd(2000, 'a') })).toEqual([]);
  expect(problems({ event, place: 'a'.repeat(201), link: link.padEnd(2001, 'a') })).toEqual(['link: link-too-long', 'place: place-too-long']);
});

test('what was already longer than that can stay as it was, but not become something else as long', () => {
  const kept = { place: 'a'.repeat(300), link: 'https://example.com/'.padEnd(3000, 'a') };
  const change = (facts: Partial<OpportunityDraft>) => {
    const result = readOpportunity({ title: 'Hack the North', applicationWindow: null, event, ...facts }, madrid, kept);
    return result.is === 'wrong' ? result.problems.map(({ code }) => code) : [];
  };
  expect(change(kept)).toEqual([]);
  expect(change({ ...kept, place: 'Toledo' })).toEqual([]);
  expect(change({ place: 'b'.repeat(300), link: `${kept.link}b` })).toEqual(['link-too-long', 'place-too-long']);
});

test('the Category and the mode come from their lists', () => {
  for (const category of ['scholarship', 'internship', 'job', 'hackathon', 'course', 'talk', 'meetup', 'other']) expect(problems({ event, category })).toEqual([]);
  for (const mode of ['in-person', 'online', 'both']) expect(problems({ event, mode })).toEqual([]);
  expect(problems({ event, category: 'party', mode: 'toString' })).toEqual(['category: not-a-category', 'mode: not-a-mode']);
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

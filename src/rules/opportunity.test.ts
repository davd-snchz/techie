import { expect, test } from 'vitest';
import { readOpportunity, type OpportunityDraft } from './opportunity';

const window = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } };
const event = { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } };

const read = (draft: Partial<OpportunityDraft>) => readOpportunity({ title: 'Hack the North', applicationWindow: null, event: null, ...draft });

function problems(draft: Partial<OpportunityDraft>) {
  const result = read(draft);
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

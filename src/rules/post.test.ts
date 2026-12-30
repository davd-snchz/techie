import { expect, test } from 'vitest';
import type { OpportunityDates, OpportunityDraft, Status } from './opportunity';
import { aheadEverywhere, datesOfPost, readPost, standingOfPost } from './post';

const madrid = 'Europe/Madrid';
const now = new Date('2027-03-06T20:00:00Z');

const day = (date: string) => ({ date });
const closing = (date: string): OpportunityDates => ({ applicationWindow: { opens: null, closes: day(date) }, event: null });

function problems(draft: Partial<OpportunityDraft>, timeZone = madrid) {
  const read = readPost({ title: 'Hack the North', applicationWindow: null, event: null, ...draft }, now, timeZone);
  return read.is === 'wrong' ? read.problems.map(({ field, code }) => `${field}: ${code}`) : [];
}

test('a Post counts as pending: by its Application Window even if its Event is still ahead', () => {
  const event = { starts: day('2027-04-01'), ends: null };
  expect(standingOfPost({ ...closing('2027-03-05'), event }, now, madrid)).toMatchObject({ is: 'passed', last: { name: 'closes' } });
  expect(standingOfPost({ ...closing('2027-03-10'), event }, now, madrid)).toMatchObject({ is: 'ahead', next: { name: 'closes', urgent: true } });
  expect(standingOfPost({ applicationWindow: null, event }, now, madrid)).toMatchObject({ is: 'ahead', next: { name: 'starts' } });
});

test('its closing date is not urgent for whoever has already applied or discarded their copy, and nothing else changes', () => {
  const post = { ...closing('2027-03-10'), event: { starts: day('2027-04-01'), ends: null } };
  const urgent = (own?: Status) => {
    const stands = standingOfPost(post, now, madrid, own);
    const dates = datesOfPost(post, now, madrid, own).map((date) => [date.name, date.urgent]);
    return stands.is === 'ahead' ? [stands.next.name, stands.next.urgent, dates] : stands;
  };
  const calm = ['closes', false, [['closes', false], ['starts', false]]];
  expect(urgent()).toEqual(['closes', true, [['closes', true], ['starts', false]]]);
  expect(urgent('pending')).toEqual(urgent());
  expect(urgent('applied')).toEqual(calm);
  expect(urgent('discarded')).toEqual(calm);
  expect(standingOfPost(closing('2027-03-05'), now, madrid, 'applied')).toMatchObject({ is: 'passed', last: { name: 'closes' } });
});

test('what has passed cannot be published, and the date that made it pass says so', () => {
  const passed = { opens: null, closes: day('2027-03-05') };
  const ahead = { starts: day('2027-04-01'), ends: null };
  expect(problems({ applicationWindow: passed, event: ahead })).toEqual(['closes: has-passed']);
  expect(problems({ event: { starts: day('2027-03-01'), ends: day('2027-03-05') } })).toEqual(['ends: has-passed']);
  expect(problems({ event: { starts: day('2027-03-05'), ends: null } })).toEqual(['starts: has-passed']);
  // With a time and no end it lasts until that day ends, which nobody has written in "ends".
  expect(problems({ event: { starts: { date: '2027-03-05', time: '10:00' }, ends: null } })).toEqual(['starts: has-passed']);
  expect(problems({ applicationWindow: { opens: null, closes: day('2027-03-06') } })).toEqual([]);
});

test('whether it has passed depends on the zone of the person', () => {
  const today = { applicationWindow: { opens: null, closes: day('2027-03-06') } };
  expect(problems(today, 'Pacific/Auckland')).toEqual(['closes: has-passed']);
  expect(problems(today, 'America/New_York')).toEqual([]);
});

test('anything that prevents saving an Opportunity prevents publishing it too', () => {
  expect(problems({ title: '', link: 'javascript:alert(1)' })).toEqual(['title: title-missing', 'dates: dates-missing', 'link: not-a-link']);
});

test('a Post is ahead everywhere only if it has passed in no zone', () => {
  expect(aheadEverywhere(closing('2027-03-08'), now)).toBe(true);
  expect(aheadEverywhere(closing('2027-03-06'), now)).toBe(false);
  const timed = { applicationWindow: { opens: null, closes: { date: '2027-03-06', time: '22:00', timeZone: madrid } }, event: null };
  expect(aheadEverywhere(timed, now)).toBe(true);
});

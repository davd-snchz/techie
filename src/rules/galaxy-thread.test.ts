import { expect, test } from 'vitest';
import { branchesOf } from './branches';
import { alongTheArm, starsOf } from './galaxy-thread';
import { standing, type DateName } from './next-date';
import type { OpportunityDates, Status } from './opportunity';

const now = new Date('2027-03-06T12:00:00Z');
const on = (date: string) => ({ date });

/** The Stars of an Opportunity, and what joins them. */
function drawn(opportunity: OpportunityDates & { status: Status }) {
  const stands = standing(opportunity, now, 'UTC');
  if (stands.is !== 'ahead') throw new Error('It has something ahead');
  const dates = branchesOf({ opportunity, next: stands.next }, now, 'UTC').map(({ date }) => date);
  return { stars: starsOf(dates).map(({ name }) => name), along: alongTheArm(dates, opportunity.status).map(({ is, from, to }) => [is, from ?? 'now', to]) };
}

const closes = on('2027-03-10');
const [starts, ends] = [on('2027-04-10'), on('2027-04-12')];

test('an open Application Window is a blade that leaves the Black Hole, and a thread leads to its Event', () => {
  expect(drawn({ status: 'pending', applicationWindow: { opens: on('2027-03-01'), closes }, event: { starts, ends: null } })).toEqual({
    stars: ['closes', 'starts'],
    along: [
      ['open', 'now', 'closes'],
      ['thread', 'closes', 'starts'],
    ],
  });
});

test('one that is not open yet is a hatched blade from the Star where it opens', () => {
  expect(drawn({ status: 'pending', applicationWindow: { opens: on('2027-03-08'), closes }, event: { starts, ends: null } })).toEqual({
    stars: ['opens', 'closes', 'starts'],
    along: [
      ['not-open', 'opens', 'closes'],
      ['thread', 'closes', 'starts'],
    ],
  });
});

test('an Event of several days is one Star with a blade as its tail', () => {
  expect(drawn({ status: 'pending', applicationWindow: null, event: { starts, ends } })).toEqual({
    stars: ['starts'],
    along: [['event', 'starts', 'ends']],
  });
});

test('an Event under way is the blade that is left of it, up to the Star of its end', () => {
  expect(drawn({ status: 'pending', applicationWindow: null, event: { starts: on('2027-03-05'), ends: on('2027-03-09') } })).toEqual({
    stars: ['ends'],
    along: [['event', 'now', 'ends']],
  });
});

test('with applications still open and the Event under way, the thread leads to its end', () => {
  expect(drawn({ status: 'pending', applicationWindow: { opens: null, closes }, event: { starts: on('2027-03-05'), ends: on('2027-03-20') } })).toEqual({
    stars: ['closes', 'ends'],
    along: [
      ['open', 'now', 'closes'],
      ['thread', 'closes', 'ends'],
    ],
  });
});

test.each<[string, OpportunityDates, DateName[], [string, string, string][]]>([
  ['only an Application Window, its blade is hollow', { applicationWindow: { opens: null, closes }, event: null }, ['closes'], [['hollow', 'now', 'closes']]],
  ['an Event, the Application Window is no longer there', { applicationWindow: { opens: null, closes }, event: { starts, ends: null } }, ['starts'], []],
])('once applied to, with %s', (_, dates, stars, along) => {
  expect(drawn({ status: 'applied', ...dates })).toEqual({ stars, along });
});

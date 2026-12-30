import { expect, test } from 'vitest';
import type { OpportunityDates, Status } from './opportunity';
import { nextToPass, passedSince, whatPassed } from './passed';

const madrid = 'Europe/Madrid';
const now = new Date('2027-03-06T12:00:00Z');

type Days = { opens?: string; closes?: string; starts?: string; ends?: string };
type Named = OpportunityDates & { name: string; status: Status };

function opportunity(name: string, status: Status, { opens, closes, starts, ends }: Days): Named {
  const on = (date: string | undefined) => (date ? { date } : null);
  return {
    name,
    status,
    applicationWindow: closes ? { opens: on(opens), closes: { date: closes } } : null,
    event: starts ? { starts: { date: starts }, ends: on(ends) } : null,
  };
}

/** `name: date day`, with a `?` if it asks whether the person applied. */
const passed = (given: Named[], timeZone = madrid) =>
  whatPassed(given, now, timeZone).map(({ opportunity, last, asks }) => `${opportunity.name}: ${last.name} ${last.day}${asks ? ' ?' : ''}`);

test('it holds what has passed given its Status, and never what was discarded', () => {
  const dates = { closes: '2027-03-01', starts: '2027-04-10' };

  expect(passed([opportunity('pending', 'pending', dates)])).toEqual(['pending: closes 2027-03-01 ?']);
  expect(passed([opportunity('applied', 'applied', dates)])).toEqual([]);
  expect(passed([opportunity('discarded', 'discarded', dates)])).toEqual([]);
  expect(passed([opportunity('still open', 'pending', { closes: '2027-03-06' })])).toEqual([]);
});

test('the last one to pass goes first, whichever of its dates it was', () => {
  expect(
    passed([
      opportunity('long ago', 'pending', { closes: '2026-03-05' }),
      opportunity('yesterday', 'applied', { closes: '2027-01-10', starts: '2027-03-01', ends: '2027-03-05' }),
      opportunity('last week', 'pending', { starts: '2027-02-27' }),
    ]),
  ).toEqual(['yesterday: ends 2027-03-05', 'last week: starts 2027-02-27', 'long ago: closes 2026-03-05']);
});

test('it only asks whether the person applied when that would bring it back', () => {
  expect(
    passed([
      opportunity('event ahead', 'pending', { closes: '2027-03-05', starts: '2027-03-06' }),
      opportunity('event over', 'pending', { closes: '2027-03-04', starts: '2027-03-05' }),
      opportunity('no event', 'pending', { closes: '2027-03-03' }),
    ]),
  ).toEqual(['event ahead: closes 2027-03-05 ?', 'event over: closes 2027-03-04', 'no event: closes 2027-03-03']);
});

test('what has passed depends on where the person is', () => {
  const closesToday = [opportunity('closes today', 'pending', { closes: '2027-03-06' })];

  expect(passed(closesToday)).toEqual([]);
  // There it is already the 7th.
  expect(passed(closesToday, 'Pacific/Kiritimati')).toEqual(['closes today: closes 2027-03-06']);
});

const since = (given: (Named & { createdAt: Date })[], lastVisit: Date | null, timeZone = madrid) =>
  passedSince(given, lastVisit, now, timeZone).map(({ opportunity }) => opportunity.name);

const longAgo = new Date('2026-01-01T12:00:00Z');
const created = (one: Named, createdAt = longAgo) => ({ ...one, createdAt });

test('since the last visit has passed only what did so after it, the first one to pass first', () => {
  const given = [
    created(opportunity('yesterday', 'pending', { closes: '2027-03-05' })),
    created(opportunity('before the visit', 'pending', { closes: '2027-03-02' })),
    created(opportunity('two days ago', 'applied', { closes: '2027-03-01', starts: '2027-03-04' })),
    created(opportunity('ahead', 'pending', { closes: '2027-03-10' })),
    created(opportunity('discarded', 'discarded', { closes: '2027-03-05' })),
  ];
  expect(since(given, new Date('2027-03-03T12:00:00Z'))).toEqual(['two days ago', 'yesterday']);
  // At the very moment when it passed, that visit already had it as passed.
  expect(since(given, new Date('2027-03-04T22:59:00Z'))).toEqual(['yesterday']);
  expect(since(given, now)).toEqual([]);
});

test('before the first visit nothing has passed since the last one', () => {
  expect(since([created(opportunity('yesterday', 'pending', { closes: '2027-03-05' }))], null)).toEqual([]);
});

test('what was already over when it was added never was a Star, so it has not passed since', () => {
  const added = new Date('2027-03-05T23:30:00Z');
  const given = [
    created(opportunity('added late', 'pending', { closes: '2027-03-05' }), added),
    created(opportunity('added in time', 'pending', { closes: '2027-03-05' }), new Date('2027-03-05T20:00:00Z')),
  ];
  expect(since(given, new Date('2027-03-01T12:00:00Z'))).toEqual(['added in time']);
});

test('what is brought back passes again with its Event, and undoing it is not passing', () => {
  const dates = { closes: '2027-03-01', starts: '2027-03-05' };
  const afterItClosed = new Date('2027-03-03T12:00:00Z');
  expect(since([created(opportunity('applied to', 'applied', dates))], afterItClosed)).toEqual(['applied to']);
  expect(since([created(opportunity('pending again', 'pending', dates))], afterItClosed)).toEqual([]);
});

test('the next one to pass is the first whose last date is over, wherever the person is', () => {
  const given = [
    opportunity('opens before', 'pending', { opens: '2027-03-07', closes: '2027-03-20' }),
    opportunity('first', 'pending', { closes: '2027-03-08', starts: '2027-03-09' }),
    opportunity('applied', 'applied', { closes: '2027-03-07', starts: '2027-03-10' }),
    opportunity('discarded', 'discarded', { closes: '2027-03-07' }),
    opportunity('passed', 'pending', { closes: '2027-03-01' }),
  ];
  expect(nextToPass(given, now, madrid)).toEqual(new Date('2027-03-08T22:59:00Z'));
  expect(nextToPass(given, now, 'Asia/Tokyo')).toEqual(new Date('2027-03-08T14:59:00Z'));
  expect(nextToPass([given[3]!, given[4]!], now, madrid)).toBeNull();
});

test('the next one to pass is told to the minute, with the time zone of its date', () => {
  const inLima = {
    status: 'pending' as const,
    applicationWindow: { opens: null, closes: { date: '2027-03-06', time: '10:30', timeZone: 'America/Lima' } },
    event: null,
  };
  expect(nextToPass([inLima], now, madrid)).toEqual(new Date('2027-03-06T15:30:00Z'));
});

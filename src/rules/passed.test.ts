import { expect, test } from 'vitest';
import type { OpportunityDates, Status } from './opportunity';
import { whatPassed } from './passed';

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

import { expect, test } from 'vitest';
import type { OpportunityDates, Status } from './opportunity';
import { inOrder } from './who-speaks-first';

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

const order = (...given: Named[]) => inOrder(given, now, madrid).map(({ opportunity }) => opportunity.name);

test('the one whose Next Date has the least time left speaks first, whatever its date is', () => {
  expect(
    order(
      opportunity('event', 'pending', { starts: '2027-03-20' }),
      opportunity('closing', 'pending', { closes: '2027-03-12' }),
      opportunity('opening', 'pending', { opens: '2027-03-09', closes: '2027-04-30' }),
      opportunity('applied, with an Event', 'applied', { closes: '2027-03-07', starts: '2027-03-15' }),
    ),
  ).toEqual(['opening', 'closing', 'applied, with an Event', 'event']);
});

test('what is applied to and has only an Application Window goes after all the others, however close it is', () => {
  expect(
    order(
      opportunity('applied, closes today', 'applied', { closes: '2027-03-06' }),
      opportunity('applied, opens tomorrow', 'applied', { opens: '2027-03-07', closes: '2027-03-20' }),
      opportunity('far away', 'pending', { starts: '2028-03-06' }),
    ),
  ).toEqual(['far away', 'applied, closes today', 'applied, opens tomorrow']);
});

test('an Event under way keeps its place the day it starts, and from the next one goes after all the others', () => {
  expect(
    order(
      opportunity('started yesterday', 'pending', { starts: '2027-03-05', ends: '2027-03-07' }),
      opportunity('applied, started yesterday', 'applied', { closes: '2027-02-01', starts: '2027-03-05', ends: '2027-03-08' }),
      opportunity('closes in a month', 'pending', { closes: '2027-04-06' }),
      opportunity('starts today', 'pending', { starts: '2027-03-06', ends: '2027-03-08' }),
    ),
  ).toEqual(['starts today', 'closes in a month', 'started yesterday', 'applied, started yesterday']);
});

test('something pending that can still be applied to keeps its place, even with its Event under way', () => {
  expect(
    order(
      opportunity('closes in ten days', 'pending', { closes: '2027-03-16' }),
      opportunity('closes in two, under way', 'pending', { closes: '2027-03-08', starts: '2027-03-01', ends: '2027-06-01' }),
    ),
  ).toEqual(['closes in two, under way', 'closes in ten days']);
});

test('the ones that go last speak first when nothing else is left, in order between them', () => {
  expect(
    order(
      opportunity('under way', 'pending', { starts: '2027-03-01', ends: '2027-03-30' }),
      opportunity('applied, only a window', 'applied', { closes: '2027-03-10' }),
    ),
  ).toEqual(['applied, only a window', 'under way']);
});

test('what has passed and what is discarded do not speak', () => {
  expect(
    order(
      opportunity('closed, with its Event ahead', 'pending', { closes: '2027-03-05', starts: '2027-04-01' }),
      opportunity('over', 'applied', { starts: '2027-03-01', ends: '2027-03-05' }),
      opportunity('discarded', 'discarded', { closes: '2027-03-12' }),
    ),
  ).toEqual([]);
});

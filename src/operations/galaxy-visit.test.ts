import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import { noteGalaxyVisit, passedSinceVisit } from './galaxy-visit';
import { createOpportunity, deleteOpportunity, updateOpportunity } from './opportunities';
import type { Person } from './sign-in';

const at = (moment: string) => new Date(`2027-03-${moment}:00Z`);

/** Ada and Eve, with the zone of Madrid. */
async function adaAndEve() {
  const { database, people } = await techieWith('ada', 'eve');
  const [ada, eve] = people.map((person): Person => ({ ...person, timeZone: 'Europe/Madrid' })) as [Person, Person];
  return {
    database,
    ada,
    eve,
    add: async (title: string, closes: string, starts?: string, person = ada, now = at('01T10:00')) => {
      const created = await createOpportunity(
        database,
        person,
        { title, applicationWindow: { opens: null, closes: { date: `2027-03-${closes}` } }, event: starts ? { starts: { date: `2027-03-${starts}` }, ends: null } : null },
        now,
      );
      if (created.is === 'wrong') throw new Error('It is right');
      return created.id;
    },
    passed: async (now: Date, person = ada) => (await passedSinceVisit(database, person, now)).passed.map(({ opportunity }) => opportunity.title),
    visit: (seenAt: Date, person = ada, now = seenAt) => noteGalaxyVisit(database, person, seenAt, now),
    set: (id: string, status: 'pending' | 'applied' | 'discarded', now: Date) => updateOpportunity(database, ada, id, { status }, now),
  };
}

test('what passes between two visits is said once, on whatever device', async () => {
  const { add, passed, visit } = await adaAndEve();
  await add('Grant', '04');
  await add('Later', '20');

  // The first visit ever has nothing before it.
  expect(await passed(at('05T10:00'))).toEqual([]);
  await visit(at('02T10:00'));
  expect(await passed(at('03T10:00'))).toEqual([]);
  // Asking is not a visit: a page that closes before the Star falls has not shown it.
  expect(await passed(at('05T10:00'))).toEqual(['Grant']);
  expect(await passed(at('05T10:00'))).toEqual(['Grant']);
  await visit(at('05T10:00'));
  expect(await passed(at('05T10:01'))).toEqual([]);
  expect(await passed(at('21T10:00'))).toEqual(['Later']);
});

test('a device that arrives late does not take the visit back, and none is in the future', async () => {
  const { add, passed, visit } = await adaAndEve();
  await add('Grant', '04');
  await visit(at('02T10:00'));
  await visit(at('05T10:00'));
  await visit(at('03T10:00'));
  expect(await passed(at('05T11:00'))).toEqual([]);

  await add('Soon', '08');
  // Nobody has seen what has not happened, whatever a browser says.
  await visit(at('30T10:00'), undefined, at('06T10:00'));
  expect(await passed(at('09T10:00'))).toEqual(['Soon']);
});

test('what was brought back passes again only with its Event', async () => {
  const { add, passed, visit, set } = await adaAndEve();
  await visit(at('01T12:00'));
  const id = await add('Congress', '04', '10');
  await visit(at('05T10:00'));

  await set(id, 'applied', at('05T10:05'));
  expect(await passed(at('05T10:10'))).toEqual([]);
  await set(id, 'pending', at('05T10:15'));
  expect(await passed(at('05T10:20'))).toEqual([]);
  await set(id, 'applied', at('05T10:25'));
  expect(await passed(at('11T10:00'))).toEqual(['Congress']);
});

test('what was discarded, deleted, already over when it was added or of someone else is not there', async () => {
  const { database, ada, eve, add, passed, visit, set } = await adaAndEve();
  await visit(at('01T12:00'));
  await set(await add('Discarded', '04'), 'discarded', at('02T10:00'));
  await deleteOpportunity(database, ada, await add('Deleted', '04'));
  await add('Added late', '03', undefined, ada, at('04T10:00'));
  await add('Of Eve', '04', undefined, eve);
  expect(await passed(at('05T10:00'))).toEqual([]);

  // And her visits are her own.
  await visit(at('06T10:00'), eve);
  await add('Grant', '05');
  expect(await passed(at('06T11:00'))).toEqual(['Grant']);
});

test('it says when the next one passes, so that the Galaxy knows when to look again', async () => {
  const { database, ada, add } = await adaAndEve();
  expect((await passedSinceVisit(database, ada, at('02T10:00'))).next).toBeNull();
  await add('Later', '20');
  await add('Grant', '04');
  expect((await passedSinceVisit(database, ada, at('02T10:00'))).next).toEqual(at('04T22:59'));
  expect((await passedSinceVisit(database, ada, at('05T10:00'))).next).toEqual(at('20T22:59'));
});

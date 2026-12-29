import { expect, test } from 'vitest';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { createOpportunity, openOpportunity } from './opportunities';
import type { Person } from './sign-in';

const now = new Date('2027-03-06T20:00:00Z');
const draft = {
  title: ' Beca  Aurora ',
  applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } },
  event: { starts: { date: '2027-04-01' }, ends: null },
};

const facts = {
  link: 'https://example.com/aurora',
  category: 'scholarship',
  mode: 'in-person',
  place: 'Madrid',
  description: 'Bring:\n\n- a laptop',
};

/** Techie with an account for each name. */
async function techieWith<const Names extends string[]>(...names: Names) {
  const auth = await createTestAuth();
  const people: Person[] = [];
  for (const name of names) {
    const visitor = new Visitor(auth);
    await visitor.signIn(`${name}@example.com`, name);
    people.push((await visitor.person())!);
  }
  return { database: auth.database, people: people as { [Index in keyof Names]: Person } };
}

test('a person creates an Opportunity, which starts as pending, and opens it', async () => {
  const { database, people: [ada] } = await techieWith('Ada');

  const created = await createOpportunity(database, ada, draft, now);
  if (created.is !== 'created') throw new Error('It was not created');

  expect(await openOpportunity(database, ada, created.id)).toEqual({
    id: created.id,
    title: 'Beca Aurora',
    status: 'pending',
    applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } },
    event: { starts: { date: '2027-04-01' }, ends: null },
    link: null,
    category: null,
    mode: null,
    place: null,
    description: null,
  });
});

test('its link, Category, mode, place and description are kept with it', async () => {
  const { database, people: [ada] } = await techieWith('Ada');

  const created = await createOpportunity(database, ada, { ...draft, ...facts }, now);
  if (created.is !== 'created') throw new Error('It was not created');

  expect(await openOpportunity(database, ada, created.id)).toMatchObject(facts);
});

test('a part that was not given is not there', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const onlyWindow = { ...draft, applicationWindow: { opens: null, closes: { date: '2027-03-20' } }, event: null };
  const onlyEvent = { ...draft, applicationWindow: null, event: { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } } };

  for (const given of [onlyWindow, onlyEvent]) {
    const created = await createOpportunity(database, ada, given, now);
    if (created.is !== 'created') throw new Error('It was not created');
    const { applicationWindow, event } = given;
    expect(await openOpportunity(database, ada, created.id)).toMatchObject({ applicationWindow, event });
  }
});

test('what is wrong is not saved, and every reason is given', async () => {
  const { database, people: [ada] } = await techieWith('Ada');

  expect(await createOpportunity(database, ada, { title: '', applicationWindow: null, event: null, link: 'javascript:alert(1)' }, now)).toEqual({
    is: 'wrong',
    problems: [
      { field: 'title', code: 'title-missing' },
      { field: 'dates', code: 'dates-missing' },
      { field: 'link', code: 'not-a-link' },
    ],
  });
});

test("someone else's Opportunity does not exist, like one that never did", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const created = await createOpportunity(database, ada, draft, now);
  if (created.is !== 'created') throw new Error('It was not created');

  expect(await openOpportunity(database, eve, created.id)).toBeNull();
  expect(await openOpportunity(database, ada, 'never-existed')).toBeNull();
  expect(await openOpportunity(database, ada, created.id)).not.toBeNull();
});

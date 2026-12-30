import { eq } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { datesOf } from '@/rules/next-date';
import type { OpportunityDraft } from '@/rules/opportunity';
import { comparableOpportunities, createOpportunity, deleteOpportunity, discardedOpportunities, duplicateOpportunity, openOpportunity, timelineOpportunities, updateOpportunity } from './opportunities';
import { changeSettings } from './settings';
import type { Person } from './sign-in';

const now = new Date('2027-03-06T20:00:00Z');
const facts = {
  link: 'https://example.com/aurora',
  category: 'scholarship',
  mode: 'in-person',
  place: 'Madrid',
  description: 'Bring:\n\n- a laptop',
};
const draft = {
  title: ' Beca  Aurora ',
  applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' } },
  event: { starts: { date: '2027-04-01', time: '09:00', timeZone: 'Asia/Tokyo' }, ends: null },
  ...facts,
};

/** The id of a new Opportunity, which has to be right. */
async function created(database: Database, person: Person, given: OpportunityDraft = draft) {
  const result = await createOpportunity(database, person, given, now);
  if (result.is !== 'created') throw new Error('It was not created');
  return result.id;
}

const later = new Date('2027-05-01T10:00:00Z');

test('a person creates an Opportunity, which starts as pending, and opens it', async () => {
  const { database, people: [ada] } = await techieWith('Ada');

  const created = await createOpportunity(database, ada, draft, now);
  if (created.is !== 'created') throw new Error('It was not created');

  expect(await openOpportunity(database, ada, created.id)).toEqual({
    id: created.id,
    title: 'Beca Aurora',
    status: 'pending',
    applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' } },
    event: { starts: { date: '2027-04-01', time: '09:00', timeZone: 'Asia/Tokyo' }, ends: null },
    ...facts,
    addedByAi: null,
    editedByAi: null,
    fromFeed: null,
    textFromFeed: false,
  });
});

test('any of the other fields can be missing, or be taken away later', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const nothing = { link: null, category: null, mode: null, place: null, description: null };

  const { title, applicationWindow, event } = draft;
  const bare = await created(database, ada, { title, applicationWindow, event });
  expect(await openOpportunity(database, ada, bare)).toMatchObject(nothing);

  const id = await created(database, ada);
  await updateOpportunity(database, ada, id, { link: null, place: 'Toledo' }, later);
  expect(await openOpportunity(database, ada, id)).toMatchObject({ ...facts, link: null, place: 'Toledo' });
  await updateOpportunity(database, ada, id, nothing, later);
  expect(await openOpportunity(database, ada, id)).toMatchObject(nothing);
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

test('a time is kept with its zone, and no date moves by changing the one of the account', async () => {
  const auth = await createTestAuth();
  const visitor = new Visitor(auth);
  await visitor.signIn('ada@example.com');
  const ada = (await visitor.person())!;
  const event = { starts: { date: '2027-04-01', time: '09:00' }, ends: { date: '2027-04-03', time: '14:30', timeZone: 'Asia/Tokyo' } };
  const applicationWindow = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' } };

  const created = await createOpportunity(auth.database, ada, { title: 'Beca Aurora', applicationWindow, event }, now);
  if (created.is !== 'created') throw new Error('It was not created');
  // Without a zone, a time is in the one that the account had when it was written.
  const kept = { applicationWindow, event: { ...event, starts: { ...event.starts, timeZone: 'Europe/Madrid' } } };
  expect(await openOpportunity(auth.database, ada, created.id)).toMatchObject(kept);

  expect(await changeSettings(auth, visitor.headers, { timeZone: 'America/New_York' }, now)).toBe('changed');
  const moved = (await visitor.person())!;
  const opened = (await openOpportunity(auth.database, moved, created.id))!;
  expect(opened).toMatchObject(kept);
  expect(datesOf(opened, now, moved.timeZone).map(({ name, day, time }) => [name, day, time])).toEqual([
    ['opens', '2027-03-10', null],
    ['closes', '2027-03-21', '07:59'],
    ['starts', '2027-04-01', '03:00'],
    ['ends', '2027-04-03', '01:30'],
  ]);
});

test('one from before there was a maximum for the place and the link still opens and changes', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  const long = { place: 'a'.repeat(300), link: 'https://example.com/'.padEnd(3000, 'a') };
  await database.update(opportunity).set(long).where(eq(opportunity.id, id));

  expect(await openOpportunity(database, ada, id)).toMatchObject(long);
  expect(await updateOpportunity(database, ada, id, { ...long, title: 'Beca Boreal' }, later)).toMatchObject({ is: 'updated' });
  expect(await openOpportunity(database, ada, id)).toMatchObject({ ...long, title: 'Beca Boreal' });
  expect(await updateOpportunity(database, ada, id, { place: 'b'.repeat(300) }, later)).toMatchObject({ is: 'wrong' });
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

test('what is changed is saved, what is not sent stays, and the answer has the previous and the new', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  const before = await openOpportunity(database, ada, id);

  // Everything in it has passed by then.
  const applicationWindow = { opens: null, closes: { date: '2027-06-20' } };
  const updated = await updateOpportunity(database, ada, id, { applicationWindow, title: undefined }, later);

  const after = { ...before, applicationWindow };
  expect(updated).toEqual({ is: 'updated', before, after });
  expect(await openOpportunity(database, ada, id)).toEqual(after);

  await updateOpportunity(database, ada, id, { title: 'Beca Boreal', event: null }, later);
  expect(await openOpportunity(database, ada, id)).toEqual({ ...after, title: 'Beca Boreal', event: null });
});

test('of a part, only the date that is sent changes', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada, { ...draft, event: { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } } });
  const { opens } = draft.applicationWindow;

  // A date is replaced whole, so the time that it had goes away.
  await updateOpportunity(database, ada, id, { applicationWindow: { closes: { date: '2027-03-25' } }, event: { ends: null } }, later);
  expect(await openOpportunity(database, ada, id)).toMatchObject({
    applicationWindow: { opens, closes: { date: '2027-03-25' } },
    event: { starts: { date: '2027-04-01' }, ends: null },
  });

  await updateOpportunity(database, ada, id, { applicationWindow: null }, later);
  expect(await updateOpportunity(database, ada, id, { applicationWindow: { opens } }, later)).toEqual({
    is: 'wrong',
    problems: [{ field: 'closes', code: 'closing-missing' }],
  });
});

test('the Status changes in any direction, and nothing else does', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  const before = await openOpportunity(database, ada, id);

  for (const status of ['applied', 'discarded', 'pending', 'discarded', 'applied', 'pending'] as const) {
    expect(await updateOpportunity(database, ada, id, { status }, later)).toMatchObject({ is: 'updated', after: { status } });
    expect(await openOpportunity(database, ada, id)).toEqual({ ...before, status });
  }
});

test('all but the dates changes even if, after moving to another zone, they would no longer be saved', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  // Those 09:00 are still the 9th in Honolulu, and a day with no time is always the one of the person.
  const applicationWindow = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-10', time: '09:00', timeZone: 'Europe/Madrid' } };
  const id = await created(database, ada, { ...draft, applicationWindow });
  const moved = { ...ada, timeZone: 'Pacific/Honolulu' };

  expect(await updateOpportunity(database, moved, id, { status: 'applied' }, later)).toMatchObject({ is: 'updated', after: { status: 'applied', applicationWindow } });
  expect(await updateOpportunity(database, moved, id, { title: 'Beca Boreal' }, later)).toMatchObject({ is: 'updated', after: { title: 'Beca Boreal', applicationWindow } });
  expect(await updateOpportunity(database, moved, id, { applicationWindow }, later)).toMatchObject({
    is: 'wrong',
    problems: [{ field: 'closes', code: 'closes-before-opening' }],
  });
});

test('a change that would leave it wrong saves nothing', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  const before = await openOpportunity(database, ada, id);

  const wrong = { title: ' ', applicationWindow: null, event: null, status: 'applied' } as const;
  expect(await updateOpportunity(database, ada, id, wrong, later)).toEqual({
    is: 'wrong',
    problems: [
      { field: 'title', code: 'title-missing' },
      { field: 'dates', code: 'dates-missing' },
    ],
  });
  expect(await openOpportunity(database, ada, id)).toEqual(before);
});

test('two changes at once, to different things, are both kept', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);

  await Promise.all([
    updateOpportunity(database, ada, id, { status: 'applied' }, later),
    updateOpportunity(database, ada, id, { title: 'Beca Boreal' }, later),
    updateOpportunity(database, ada, id, { event: null }, later),
  ]);
  expect(await openOpportunity(database, ada, id)).toMatchObject({ status: 'applied', title: 'Beca Boreal', event: null });
});

test("nobody changes someone else's Opportunity, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await created(database, ada);
  const before = await openOpportunity(database, ada, id);

  for (const changes of [{ title: 'Mine' }, { status: 'discarded' }, { title: '' }] as const) {
    expect(await updateOpportunity(database, eve, id, changes, later)).toEqual({ is: 'not-found' });
    expect(await updateOpportunity(database, eve, 'never-existed', changes, later)).toEqual({ is: 'not-found' });
  }
  expect(await openOpportunity(database, ada, id)).toEqual(before);
});

test('a duplicate is another one, pending, with everything of the original except what is changed', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  await updateOpportunity(database, ada, id, { status: 'applied' }, now);
  const original = await openOpportunity(database, ada, id);

  const same = await duplicateOpportunity(database, ada, id, {}, later);
  if (same.is !== 'created') throw new Error('It was not duplicated');
  expect(same.id).not.toBe(id);
  expect(await openOpportunity(database, ada, same.id)).toEqual({ ...original, id: same.id, status: 'pending' });

  const applicationWindow = { opens: null, closes: { date: '2028-03-20' } };
  const nextRound = await duplicateOpportunity(database, ada, id, { applicationWindow }, later);
  if (nextRound.is !== 'created') throw new Error('It was not duplicated');
  expect(await openOpportunity(database, ada, nextRound.id)).toEqual({ ...original, id: nextRound.id, status: 'pending', applicationWindow });

  expect(await duplicateOpportunity(database, ada, id, { title: '' }, later)).toEqual({
    is: 'wrong',
    problems: [{ field: 'title', code: 'title-missing' }],
  });
  expect(await openOpportunity(database, ada, id)).toEqual(original);
});

test("nobody duplicates someone else's Opportunity, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await created(database, ada);

  expect(await duplicateOpportunity(database, eve, id, {}, later)).toEqual({ is: 'not-found' });
  expect(await duplicateOpportunity(database, eve, id, draft, later)).toEqual({ is: 'not-found' });
  expect(await duplicateOpportunity(database, eve, 'never-existed', draft, later)).toEqual({ is: 'not-found' });
});

test('what is deleted is gone, and only that', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const [id, other] = [await created(database, ada), await created(database, ada)];

  expect(await deleteOpportunity(database, ada, id)).toBe('deleted');
  expect(await openOpportunity(database, ada, id)).toBeNull();
  expect(await deleteOpportunity(database, ada, id)).toBe('not-found');
  expect(await openOpportunity(database, ada, other)).not.toBeNull();
});

test("nobody deletes someone else's Opportunity, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await created(database, ada);

  expect(await deleteOpportunity(database, eve, id)).toBe('not-found');
  expect(await deleteOpportunity(database, eve, 'never-existed')).toBe('not-found');
  expect(await openOpportunity(database, ada, id)).not.toBeNull();
});

test('a person sees only what they discarded, the last one first, until they recover it', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const [first, second, third] = [await created(database, ada), await created(database, ada), await created(database, ada)];
  const day = (date: number) => new Date(Date.UTC(2027, 4, date));
  await updateOpportunity(database, ada, second, { status: 'discarded' }, day(1));
  await updateOpportunity(database, ada, first, { status: 'discarded' }, day(2));
  await updateOpportunity(database, ada, third, { status: 'applied' }, day(3));
  const hers = await created(database, eve);
  await updateOpportunity(database, eve, hers, { status: 'discarded' }, day(3));

  const ids = async (person: Person) => (await discardedOpportunities(database, person)).map(({ id }) => id);
  expect(await ids(ada)).toEqual([first, second]);
  expect(await ids(eve)).toEqual([hers]);
  expect((await discardedOpportunities(database, ada))[0]).toEqual(await openOpportunity(database, ada, first));

  await updateOpportunity(database, ada, first, { status: 'pending' }, day(4));
  expect(await ids(ada)).toEqual([second]);
});

test('the Timeline has what the person keeps, pending or applied, and nothing of anyone else', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const [pending, applied, discarded] = [await created(database, ada), await created(database, ada), await created(database, ada)];
  await updateOpportunity(database, ada, applied, { status: 'applied' }, now);
  await updateOpportunity(database, ada, discarded, { status: 'discarded' }, now);
  const hers = await created(database, eve);

  const timeline = await timelineOpportunities(database, ada);
  expect(timeline.map(({ id }) => id).toSorted()).toEqual([pending, applied].toSorted());
  expect(timeline).toContainEqual(await openOpportunity(database, ada, applied));
  expect((await timelineOpportunities(database, eve)).map(({ id }) => id)).toEqual([hers]);
});

test('what a new Opportunity is compared with is all that the person has, discarded or not, except the original of a duplicate', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const [id, discarded] = [await created(database, ada), await created(database, ada, { ...draft, title: 'Beca Boreal' })];
  await updateOpportunity(database, ada, discarded, { status: 'discarded' }, later);
  await created(database, eve);

  const { applicationWindow, event, link } = draft;
  const [first, second] = [
    { id, title: 'Beca Aurora', status: 'pending', applicationWindow, event, link, textFromFeed: false },
    { id: discarded, title: 'Beca Boreal', status: 'discarded', applicationWindow, event, link, textFromFeed: false },
  ];
  const all = await comparableOpportunities(database, ada);
  expect(all).toHaveLength(2);
  expect(all).toEqual(expect.arrayContaining([first, second]));
  expect(await comparableOpportunities(database, ada, { except: id })).toEqual([second]);
});

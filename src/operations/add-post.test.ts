import { eq, sql } from 'drizzle-orm';
import { expect, test, vi } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { Database } from '@/database/client';
import { post } from '@/database/schema';
import type { OpportunityDraft } from '@/rules/opportunity';
import { addPost, copiesOf, type AddedPost } from './add-post';
import { openPost, publishNew, publishOpportunity } from './feed';
import { deleteOpportunity, duplicateOpportunity, openOpportunity, timelineOpportunities, updateOpportunity } from './opportunities';
import { deleteAccount, personalData } from './personal-data';
import type { Person } from './sign-in';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const later = new Date('2027-03-08T20:00:00Z');

const day = (date: string) => ({ date });
const draft = {
  title: 'Beca Aurora',
  applicationWindow: { opens: null, closes: { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' } },
  event: { starts: day('2027-04-01'), ends: null },
  link: 'https://example.com/aurora',
  category: 'scholarship',
  mode: 'in-person',
  place: 'Madrid',
  description: 'Bring:\n\n- a laptop',
};

/** The id of a new Post. */
async function posted(database: Database, person: Person, given: Partial<OpportunityDraft> = {}) {
  const published = await publishNew(database, person, { ...draft, ...given }, now, { postsPerDay: 100 });
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  return published.id;
}

const idOf = (added: AddedPost) => {
  if (added.is !== 'added') throw new Error(`It was not added: ${added.is}`);
  return added.id;
};

test('a person adds a Post as its preview says: a pending copy of their own that remembers its Post', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const postId = await posted(database, ada);
  expect(await copiesOf(database, eve)).toEqual({});

  const id = idOf(await addPost(database, eve, postId, { ...draft, title: 'Aurora, for me' }, later));
  expect(await openOpportunity(database, eve, id)).toEqual({
    ...draft,
    id,
    title: 'Aurora, for me',
    status: 'pending',
    addedByAi: null,
    editedByAi: null,
    fromFeed: { postId, at: later },
    textFromFeed: true,
  });
  expect(await copiesOf(database, eve)).toEqual({ [postId]: { id, status: 'pending' } });
  // Nobody else has anything new, and the Post is as it was.
  expect(await copiesOf(database, ada)).toEqual({});
  expect(await openOpportunity(database, ada, id)).toBeNull();
  expect(await openPost(database, null, postId)).toMatchObject({ title: 'Beca Aurora', author: 'Ada' });
  expect(await timelineOpportunities(database, ada)).toHaveLength(1);
});

test('a Post that is added many times at once leaves one copy', async () => {
  const { database, people: [ada, eve, mary] } = await techieWith('Ada', 'Eve', 'Mary');
  const postId = await posted(database, ada);
  const all = await Promise.all(Array.from({ length: 8 }, () => addPost(database, eve, postId, draft, now)));
  const [id, ...others] = all.filter(({ is }) => is === 'added').map(idOf);
  expect(others).toEqual([]);
  expect(all.filter(({ is }) => is !== 'added')).toEqual(Array(7).fill({ is: 'already-added', id }));
  expect(await timelineOpportunities(database, eve)).toHaveLength(1);
  expect(await addPost(database, mary, postId, draft, now)).toMatchObject({ is: 'added' });
});

test('a copy counts as already there even if it is discarded, and once deleted the Post can be added again', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const postId = await posted(database, ada);
  const id = idOf(await addPost(database, eve, postId, draft, now));
  await updateOpportunity(database, eve, id, { status: 'discarded' }, now);
  expect(await copiesOf(database, eve)).toEqual({ [postId]: { id, status: 'discarded' } });
  expect(await addPost(database, eve, postId, draft, now)).toEqual({ is: 'already-added', id });

  await deleteOpportunity(database, eve, id);
  expect(await copiesOf(database, eve)).toEqual({});
  expect(await openPost(database, eve, postId)).not.toBeNull();
  expect(await addPost(database, eve, postId, draft, now)).toMatchObject({ is: 'added' });
});

test('a Post that has passed for the person cannot be added, whatever its preview says', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const window = { opens: null, closes: day('2027-03-06') };
  const postId = await posted(database, ada, { applicationWindow: window });
  const inAuckland = { ...eve, timeZone: 'Pacific/Auckland' };
  expect(await addPost(database, inAuckland, postId, draft, now)).toEqual({ is: 'passed' });
  expect(await addPost(database, eve, postId, draft, later)).toEqual({ is: 'passed' });
  expect(await timelineOpportunities(database, eve)).toEqual([]);
  // In Madrid it is still open. What the person writes in their own copy may have passed, as in any other.
  const mine = { ...draft, applicationWindow: { opens: null, closes: day('2027-03-01') } };
  expect(await addPost(database, eve, postId, mine, now)).toMatchObject({ is: 'added' });
});

test('what cannot be saved is said, and neither an own Post nor one that does not exist is added', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const postId = await posted(database, ada);
  expect(await addPost(database, eve, postId, { ...draft, title: ' ' }, now)).toEqual({ is: 'wrong', problems: [{ field: 'title', code: 'title-missing' }] });
  expect(await addPost(database, ada, postId, draft, now)).toEqual({ is: 'own' });
  expect(await addPost(database, eve, 'never-existed', draft, now)).toEqual({ is: 'not-found' });
  expect(await timelineOpportunities(database, eve)).toEqual([]);
});

test('a Post that changes while its preview is open is added as it was seen, unless it has passed or is gone', async () => {
  const { database, people: [ada, eve, mary] } = await techieWith('Ada', 'Eve', 'Mary');
  const postId = await posted(database, ada);
  await database.update(post).set({ title: 'Something else' }).where(eq(post.id, postId));
  const id = idOf(await addPost(database, eve, postId, draft, now));
  expect(await openOpportunity(database, eve, id)).toMatchObject({ title: 'Beca Aurora' });

  await database.update(post).set({ closesOn: '2027-03-01' }).where(eq(post.id, postId));
  expect(await addPost(database, mary, postId, draft, now)).toEqual({ is: 'passed' });
  await database.delete(post).where(eq(post.id, postId));
  expect(await addPost(database, mary, postId, draft, now)).toEqual({ is: 'not-found' });
  expect(await timelineOpportunities(database, mary)).toEqual([]);
});

test('deleting a Post while others add it neither fails nor leaves a copy that points to nothing', async () => {
  const { database, people: [ada, ...others] } = await techieWith('Ada', 'Eve', 'Mary', 'Joan');
  const postId = await posted(database, ada);
  const [, ...added] = await Promise.all([
    database.delete(post).where(eq(post.id, postId)),
    ...others.map((person) => addPost(database, person, postId, draft, now)),
  ]);
  for (const [index, one] of added.entries()) {
    expect(['added', 'not-found']).toContain(one.is);
    const own = await timelineOpportunities(database, others[index]!);
    expect(own.map(({ fromFeed }) => fromFeed)).toEqual(one.is === 'added' ? [{ postId: null, at: now }] : []);
  }
});

test('later changes to a copy or to its Post never reach the other', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const postId = await posted(database, ada);
  const id = idOf(await addPost(database, eve, postId, draft, now));
  await updateOpportunity(database, eve, id, { title: 'Mine', status: 'applied', link: null }, later);
  expect(await openPost(database, eve, postId)).toEqual({ ...draft, id: postId, author: 'Ada', publishedAt: now, editedAt: null, mine: false, upvotes: 0, upvoted: false });

  await database.update(post).set({ title: 'Of Ada', place: 'Toledo' }).where(eq(post.id, postId));
  const copy = { ...draft, title: 'Mine', link: null, status: 'applied', fromFeed: { postId, at: now }, textFromFeed: true };
  expect(await openOpportunity(database, eve, id)).toMatchObject(copy);
});

test('when the Post or the account of its author is deleted, the copy stays with nothing about them', async () => {
  const { auth, database, visitors: [adaVisits, eveVisits], people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const [first, second] = [await posted(database, ada, { title: 'First' }), await posted(database, ada, { title: 'Second' })];
  const ids = [idOf(await addPost(database, eve, first, draft, now)), idOf(await addPost(database, eve, second, draft, later))];

  await database.delete(post).where(eq(post.id, first));
  expect(await openOpportunity(database, eve, ids[0]!)).toMatchObject({ ...draft, status: 'pending', fromFeed: { postId: null, at: now }, textFromFeed: true });
  expect(await openOpportunity(database, eve, ids[1]!)).toMatchObject({ fromFeed: { postId: second, at: later } });

  expect(await deleteAccount(auth, adaVisits.headers, ada.id)).toMatchObject({ is: 'deleted' });
  expect(await openOpportunity(database, eve, ids[1]!)).toMatchObject({ ...draft, status: 'pending', fromFeed: { postId: null, at: later }, textFromFeed: true });
  expect(await copiesOf(database, eve)).toEqual({});

  const data = await personalData(auth, eveVisits.headers, later);
  expect(data!.opportunities).toHaveLength(2);
  expect(data!.opportunities).toContainEqual(expect.objectContaining({ id: ids[1], postId: null, addedFromFeedAt: later, textFromFeed: true }));
  for (const trace of ['Ada', 'ada@example.com', ada.id, first, second]) expect(JSON.stringify(data)).not.toContain(trace);
});

test('deleting the account of who added a Post touches neither the Post nor the copies of the others', async () => {
  const { auth, database, visitors: [, eveVisits], people: [ada, eve, mary] } = await techieWith('Ada', 'Eve', 'Mary');
  const postId = await posted(database, ada);
  await addPost(database, eve, postId, draft, now);
  const id = idOf(await addPost(database, mary, postId, draft, now));
  expect(await deleteAccount(auth, eveVisits.headers, eve.id)).toMatchObject({ is: 'deleted' });
  expect(await openPost(database, null, postId)).toMatchObject({ author: 'Ada' });
  expect(await copiesOf(database, mary)).toEqual({ [postId]: { id, status: 'pending' } });
});

test('a duplicate of a copy has no Post nor origin, but its words still came from the Feed', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const postId = await posted(database, ada);
  const id = idOf(await addPost(database, eve, postId, draft, now));
  const duplicate = await duplicateOpportunity(database, eve, id, { title: 'Next round' }, later);
  if (duplicate.is !== 'created') throw new Error('It was not duplicated');
  expect(await openOpportunity(database, eve, duplicate.id)).toMatchObject({ title: 'Next round', status: 'pending', fromFeed: null, textFromFeed: true });
  expect(await copiesOf(database, eve)).toEqual({ [postId]: { id, status: 'pending' } });

  const [own] = await timelineOpportunities(database, ada);
  const ofOwn = await duplicateOpportunity(database, ada, own!.id, {}, later);
  if (ofOwn.is !== 'created') throw new Error('It was not duplicated');
  expect(await openOpportunity(database, ada, ofOwn.id)).toMatchObject({ fromFeed: null, textFromFeed: false });
});

test('deleting an account and an Opportunity that was copied from it and published, both at once, does both', async () => {
  const { auth, database, visitors: [adaVisits], people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const soon = { applicationWindow: { opens: null, closes: day('2027-03-07') }, event: null };
  const copy = idOf(await addPost(database, eve, await posted(database, ada, soon), draft, now));
  const published = await publishOpportunity(database, eve, copy, draft, later, { postsPerDay: 100 });
  if (published.is !== 'published') throw new Error('It was not published');
  await setUpvote(database, ada, published.id, true, later);

  const waiting = (count: number) =>
    vi.waitFor(async () => {
      const { rows } = await database.execute(sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`);
      expect(rows).toHaveLength(count);
    });
  const both: Promise<unknown>[] = [];
  await database.transaction(async (blocking) => {
    // The two of them wait for this Post, with what each one has locked before.
    await blocking.select().from(post).where(eq(post.id, published.id)).for('update');
    both.push(deleteAccount(auth, adaVisits.headers, ada.id));
    await waiting(1);
    both.push(deleteOpportunity(database, eve, copy));
    await waiting(2);
  });
  expect(await Promise.all(both)).toMatchObject([{ is: 'deleted' }, 'deleted']);
  expect(await openPost(database, null, published.id)).toMatchObject({ author: 'Eve', upvotes: 0 });
});

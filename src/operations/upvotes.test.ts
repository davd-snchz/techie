import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { Database } from '@/database/client';
import type { OpportunityDraft } from '@/rules/opportunity';
import { deletePost, feedPage, myPosts, openPost, publishNew, updatePost } from './feed';
import { deleteAccount, personalData } from './personal-data';
import type { Person } from './sign-in';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const later = (hours: number) => new Date(now.getTime() + hours * 60 * 60 * 1000);
const draft = {
  title: 'Beca Aurora',
  applicationWindow: { opens: null, closes: { date: '2027-03-20' } },
  event: null,
} satisfies OpportunityDraft;

async function posted(database: Database, author: Person, given: Partial<OpportunityDraft> = {}, at = now) {
  const published = await publishNew(database, author, { ...draft, ...given }, at, { postsPerDay: 1000 });
  if (published.is !== 'published') throw new Error('It was not published');
  return published.id;
}

/** The number that anyone sees. */
const upvotesOf = async (database: Database, id: string) => (await openPost(database, null, id))!.upvotes;

test('a person upvotes a Post once and can take it back, and only they are told that it is theirs', async () => {
  const { database, people: [ada, eve, bob] } = await techieWith('Ada', 'Eve', 'Bob');
  const id = await posted(database, ada);
  expect(await openPost(database, eve, id)).toMatchObject({ upvotes: 0, upvoted: false });

  expect(await setUpvote(database, eve, id, true, now)).toEqual({ is: 'saved', upvotes: 1, upvoted: true });
  expect(await setUpvote(database, eve, id, true, now)).toEqual({ is: 'saved', upvotes: 1, upvoted: true });
  expect(await setUpvote(database, bob, id, true, now)).toEqual({ is: 'saved', upvotes: 2, upvoted: true });
  expect(await openPost(database, eve, id)).toMatchObject({ upvotes: 2, upvoted: true });
  for (const person of [ada, null]) expect(await openPost(database, person, id)).toMatchObject({ upvotes: 2, upvoted: false });
  expect((await feedPage(database, { person: eve, timeZone: eve.timeZone, now })).posts).toMatchObject([{ upvotes: 2, upvoted: true }]);
  expect(await myPosts(database, ada)).toMatchObject([{ upvotes: 2, upvoted: false }]);

  expect(await setUpvote(database, eve, id, false, now)).toEqual({ is: 'saved', upvotes: 1, upvoted: false });
  expect(await setUpvote(database, eve, id, false, now)).toEqual({ is: 'saved', upvotes: 1, upvoted: false });
  expect(await openPost(database, bob, id)).toMatchObject({ upvotes: 1, upvoted: true });
});

test('nobody upvotes their own Post, one that has passed for them or one that does not exist', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  expect(await setUpvote(database, ada, id, true, now)).toEqual({ is: 'own', upvotes: 0, upvoted: false });
  expect(await setUpvote(database, eve, 'never-existed', true, now)).toEqual({ is: 'not-found' });

  await setUpvote(database, eve, id, true, now);
  // 23:59 of 20 March in Madrid, where Eve is.
  const over = new Date('2027-03-20T23:00:00Z');
  for (const give of [true, false]) expect(await setUpvote(database, eve, id, give, over)).toEqual({ is: 'passed', upvotes: 1, upvoted: true });
  const passed = await posted(database, ada, {}, later(1));
  expect(await setUpvote(database, eve, passed, true, over)).toEqual({ is: 'passed', upvotes: 0, upvoted: false });

  await deletePost(database, ada, id, now);
  expect(await setUpvote(database, eve, id, true, now)).toEqual({ is: 'not-found' });
});

test('many times at once leaves one Upvote or none, and the number is right', async () => {
  const names = ['Ada', 'Eve', 'Bob', 'Cleo', 'Dan'] as const;
  const { database, people: [ada, ...voters] } = await techieWith(...names);
  const id = await posted(database, ada);
  const all = (give: (index: number) => boolean) =>
    Promise.all(voters.flatMap((person) => Array.from({ length: 6 }, (_, index) => setUpvote(database, person, id, give(index), now))));

  await all(() => true);
  expect(await upvotesOf(database, id)).toBe(4);
  await all((index) => index % 2 === 0);
  const theirs = await Promise.all(voters.map(async (person) => (await openPost(database, person, id))!.upvoted));
  expect(await upvotesOf(database, id)).toBe(theirs.filter(Boolean).length);
  await all(() => false);
  expect(await upvotesOf(database, id)).toBe(0);
});

test('editing a Post keeps its Upvotes, and publishing it again after deleting it starts from none', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  await setUpvote(database, eve, id, true, now);
  await updatePost(database, ada, id, { ...draft, title: 'Another title' }, later(1));
  expect(await openPost(database, eve, id)).toMatchObject({ title: 'Another title', upvotes: 1, upvoted: true });
  await deletePost(database, ada, id, now);
  expect(await upvotesOf(database, await posted(database, ada))).toBe(0);
});

test('deleting an account takes its Upvotes away from every number', async () => {
  const { auth, database, visitors: [, eveVisits], people: [ada, eve, bob] } = await techieWith('Ada', 'Eve', 'Bob');
  const [both, onlyEve] = [await posted(database, ada), await posted(database, ada)];
  const ofEve = await posted(database, eve);
  for (const [person, id] of [[eve, both], [bob, both], [eve, onlyEve], [bob, ofEve], [ada, ofEve]] as const) await setUpvote(database, person, id, true, now);

  expect(await deleteAccount(auth, eveVisits.headers, eve.id)).toMatchObject({ is: 'deleted' });
  expect(await upvotesOf(database, both)).toBe(1);
  expect(await upvotesOf(database, onlyEve)).toBe(0);
  expect(await openPost(database, bob, both)).toMatchObject({ upvotes: 1, upvoted: true });
  // Whoever no longer exists does not upvote.
  expect(await setUpvote(database, eve, onlyEve, true, now)).toEqual({ is: 'not-found' });
});

test('accounts and Posts that go away at once, while others upvote, leave the numbers right', async () => {
  const names = Array.from({ length: 8 }, (_, index) => `Voter${index}`);
  const { auth, database, visitors, people } = await techieWith('Ada', 'Eve', ...names);
  const [ada, eve, ...voters] = people as [Person, Person, ...Person[]];
  const ids: string[] = [];
  for (let index = 0; index < 12; index += 1) ids.push(await posted(database, index % 2 ? ada : eve, { title: `Post ${index}` }));
  await Promise.all(voters.flatMap((person) => ids.map((id) => setUpvote(database, person, id, true, now))));
  await Promise.all([...ids.slice(6).filter((_, index) => index % 2)].map((id) => setUpvote(database, eve, id, true, now)));

  await Promise.all([
    // Eve, who has Posts of her own, and half of the voters.
    ...[1, 2, 3, 4, 5].map((index) => deleteAccount(auth, visitors[index]!.headers, people[index]!.id)),
    ...ids.slice(0, 4).map((id, index) => deletePost(database, index % 2 ? ada : eve, id, now)),
    ...voters.flatMap((person, index) => ids.toReversed().map((id) => setUpvote(database, person, id, index % 2 === 0, now))),
  ]);

  const left = voters.slice(4);
  for (const id of ids) {
    const post = await openPost(database, null, id);
    const theirs = await Promise.all(left.map(async (person) => (await openPost(database, person, id))?.upvoted));
    expect(post?.upvotes ?? 0).toBe(theirs.filter(Boolean).length);
  }
  expect(await upvotesOf(database, ids[11]!)).toBe(2);
});

test('the author is never told who upvoted, not even in their download, and whoever did has it in theirs', async () => {
  const { auth, database, visitors: [adaVisits, eveVisits], people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  await setUpvote(database, eve, id, true, now);

  const ofAuthor = JSON.stringify([await personalData(auth, adaVisits.headers, now), await openPost(database, ada, id), await myPosts(database, ada)]);
  for (const secret of [eve.id, 'Eve', eve.email]) expect(ofAuthor).not.toContain(secret);
  expect(await personalData(auth, adaVisits.headers, now)).toMatchObject({ posts: [{ upvotes: 1 }], upvotes: [] });
  expect((await personalData(auth, eveVisits.headers, now))!.upvotes).toEqual([{ userId: eve.id, postId: id, counts: true }]);
});

import { sql } from 'drizzle-orm';
import { expect, test, vi } from 'vitest';
import { Ai, connect, readClaude } from '../../tests/operations/ai';
import { techieWith } from '../../tests/operations/people';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import type { Database } from '@/database/client';
import { wholeFeed } from '@/rules/feed-search';
import type { OpportunityDraft } from '@/rules/opportunity';
import { addPost } from './add-post';
import { blockAuthor, blockedAccounts, dismissReports, postsToReview, postsWaiting, reportedPosts, setAdministrator, takeDownPost, unblockAccount } from './administrator';
import { closeBlockNotice, isBlocked, isHidden, seesBlockNotice, setBlocked } from './block';
import { deletePost, feedPage, myPosts, openPost, originalOf, postWithLink, publishable, publishNew, publishOpportunity, updatePost } from './feed';
import { lockAccount } from './lock-account';
import { createOpportunity, openOpportunity, timelineOpportunities, updateOpportunity } from './opportunities';
import { deleteAccount, personalData } from './personal-data';
import { notices, postToReport, reportPost } from './reports';
import { changePublicName } from './settings';
import type { Person } from './sign-in';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const later = (hours: number) => new Date(now.getTime() + hours * 60 * 60 * 1000);
const limits = { postsPerDay: 1000 };
const reportLimits = { reportsPerDay: 20 };
const spam = { reason: 'spam', words: '', seenEdits: 0 };
const draft = {
  title: 'Win money from home',
  applicationWindow: { opens: null, closes: { date: '2027-03-20' } },
  event: null,
  link: 'https://example.com/money',
} satisfies OpportunityDraft;

async function posted(database: Database, author: Person, given: Partial<OpportunityDraft> = {}, at = now) {
  const published = await publishNew(database, author, { ...draft, ...given }, at, limits);
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  return published.id;
}

/** Techie with an Administrator and three people more. */
async function techie() {
  const all = await techieWith('Root', 'Ada', 'Eve', 'Bob');
  await setAdministrator(all.database, 'root@example.com', true);
  return all;
}

const idOf = async (database: Database, root: Person, name: string) => (await blockedAccounts(database, root))!.find(({ publicName }) => publicName === name)!.id;
const unblock = async (database: Database, root: Person, name: string) => unblockAccount(database, root, await idOf(database, root, name));

/** Every title that the Feed gives to someone, in both orders and also in a search. */
async function titlesFor(database: Database, person: Person | null) {
  const searches = (['newest', 'most-voted'] as const).flatMap((order) => ['', 'money'].map((text) => ({ ...wholeFeed, order, text })));
  const pages = await Promise.all(searches.map((search) => feedPage(database, { person, timeZone: 'Europe/Madrid', now, search })));
  return pages.map(({ posts }) => posts.map(({ title }) => title));
}

test('blocking an account hides its Posts wherever they could be seen, and unblocking brings them back as they were', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const id = await posted(database, ada);
  await posted(database, eve, { title: 'Honest money', link: null }, later(-1));
  const added = await addPost(database, bob, id, draft, now);
  if (added.is !== 'added') throw new Error('It was not added');
  const copy = async () => (await openOpportunity(database, bob, added.id))!;
  const before = await openPost(database, bob, id);

  expect(await blockAuthor(database, root, { postId: id, seenEdits: 0 }, now)).toBe('done');
  for (const person of [null, bob, root, ada]) {
    expect(await titlesFor(database, person)).toEqual(Array(4).fill(['Honest money']));
    expect(await postWithLink(database, person, draft.link, now)).toBeNull();
  }
  for (const person of [null, bob, root]) expect(await openPost(database, person, id)).toBeNull();
  expect(await isHidden(database, id)).toBe(true);
  expect(await isHidden(database, 'never-existed')).toBe(false);
  // The copy that someone has stays. The Post still exists and has not passed, so the copy cannot be published.
  expect(await originalOf(database, bob, await copy(), now)).toEqual({ id, hidden: true });
  expect(await publishable(database, bob, now)).toMatchObject([{ id: added.id, original: { id, hidden: true } }]);
  expect(await publishOpportunity(database, bob, added.id, draft, now, limits)).toEqual({ is: 'copy-of-hidden' });
  // Its author still has it.
  expect(await myPosts(database, ada)).toMatchObject([{ id }]);
  expect(await openPost(database, ada, id)).toMatchObject({ mine: true });

  expect(await unblock(database, root, 'Ada')).toBe('done');
  expect(await titlesFor(database, null)).toEqual([[draft.title, 'Honest money'], [draft.title, 'Honest money'], [draft.title, 'Honest money'], [draft.title, 'Honest money']]);
  expect(await openPost(database, bob, id)).toEqual(before);
  expect(await isHidden(database, id)).toBe(false);
  expect(await originalOf(database, bob, await copy(), now)).toEqual({ id, hidden: false });
});

test('a copy can be published once its original has passed or is deleted, also if it was hidden', async () => {
  const { database, people: [root, ada, , bob] } = await techie();
  const soon = { applicationWindow: { opens: null, closes: { date: '2027-03-10' } } };
  const [passes, goes] = [await posted(database, ada, soon), await posted(database, ada, { title: 'Second' })];
  const copies: string[] = [];
  for (const id of [passes, goes]) {
    const added = await addPost(database, bob, id, draft, now);
    if (added.is === 'added') copies.push(added.id);
  }
  await blockAuthor(database, root, { postId: goes, seenEdits: 0 }, now);
  const publish = (id: string, at: Date) => publishOpportunity(database, bob, id, draft, at, limits);

  const afterwards = later(24 * 5);
  expect(await publish(copies[0]!, afterwards)).toMatchObject({ is: 'published' });
  expect(await publish(copies[1]!, afterwards)).toEqual({ is: 'copy-of-hidden' });
  await deletePost(database, ada, goes, afterwards);
  expect(await publish(copies[1]!, afterwards)).toMatchObject({ is: 'published' });
});

test('the Feed goes on twenty at a time however many hidden Posts are in between', async () => {
  const { database, people: [root, ada, eve] } = await techie();
  let last = '';
  for (let index = 0; index < 50; index += 1) last = await posted(database, ada, {}, later(-2));
  for (let index = 0; index < 22; index += 1) await posted(database, eve, { title: `${index}` }, later(index < 11 ? -3 : -1));
  await blockAuthor(database, root, { postId: last, seenEdits: 0 }, now);
  for (const order of ['newest', 'most-voted'] as const) {
    const search = { ...wholeFeed, order };
    const first = await feedPage(database, { person: null, timeZone: 'UTC', now, search });
    expect(first).toMatchObject({ more: true });
    const had = first.posts.map(({ id }) => id);
    const second = await feedPage(database, { person: null, timeZone: 'UTC', now, search, after: first.posts.at(-1)!, had });
    expect(second.more).toBe(false);
    const titles = [...first.posts, ...second.posts].map(({ title }) => title);
    expect(titles).toEqual(Array.from({ length: 22 }, (_, index) => `${21 - index}`));
  }
});

test('the Upvotes of a blocked account do not count, and come back when it is unblocked', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const [first, second] = [await posted(database, ada), await posted(database, ada, { title: 'Second' })];
  const ofEve = await posted(database, eve);
  for (const [person, id] of [[eve, first], [bob, first], [eve, second]] as const) await setUpvote(database, person, id, true, now);
  const numbers = async () => (await Promise.all([first, second].map((id) => openPost(database, null, id)))).map((post) => post!.upvotes);
  expect(await numbers()).toEqual([2, 1]);

  await blockAuthor(database, root, { postId: ofEve, seenEdits: 0 }, now);
  expect(await numbers()).toEqual([1, 0]);
  expect((await feedPage(database, { person: null, timeZone: 'UTC', now, search: { ...wholeFeed, order: 'most-voted' } })).posts.map(({ upvotes }) => upvotes)).toEqual([1, 0]);
  // Doing it twice changes nothing.
  await blockAuthor(database, root, { postId: ofEve, seenEdits: 0 }, now);
  expect(await numbers()).toEqual([1, 0]);

  const eves = await idOf(database, root, 'Eve');
  expect(await unblockAccount(database, root, eves)).toBe('done');
  expect(await unblockAccount(database, root, eves)).toBe('done');
  expect(await numbers()).toEqual([2, 1]);
  expect(await openPost(database, eve, first)).toMatchObject({ upvoted: true });
});

test('a blocked account that is deleted takes away only what counted, and its email starts again without the block', async () => {
  const { auth, database, visitors: [, , eveVisits], people: [root, ada, eve, bob] } = await techie();
  const id = await posted(database, ada);
  const ofEve = await posted(database, eve);
  for (const person of [eve, bob]) await setUpvote(database, person, id, true, now);
  await blockAuthor(database, root, { postId: ofEve, seenEdits: 0 }, now);
  const eves = await idOf(database, root, 'Eve');

  expect(await deleteAccount(auth, eveVisits.headers, eve.id)).toMatchObject({ is: 'deleted' });
  expect(await openPost(database, null, id)).toMatchObject({ upvotes: 1 });
  expect(await blockedAccounts(database, root)).toEqual([]);
  expect(await unblockAccount(database, root, eves)).toBe('gone');

  await eveVisits.signIn('eve@example.com', 'Eve');
  const again = (await eveVisits.person())!;
  expect(await isBlocked(database, again)).toBe(false);
  expect(await publishNew(database, again, draft, now, limits)).toMatchObject({ is: 'published' });
});

test('a blocked account cannot publish, edit its Posts, upvote or report, and nothing changes when it tries', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const own = await posted(database, eve);
  const [upvoted, other] = [await posted(database, ada), await posted(database, ada, { title: 'Other' })];
  await setUpvote(database, eve, upvoted, true, now);
  const created = await createOpportunity(database, eve, draft, now);
  if (created.is !== 'created') throw new Error('It was not created');
  await blockAuthor(database, root, { postId: own, seenEdits: 0 }, now);
  expect(await isBlocked(database, eve)).toBe(true);
  expect(await isBlocked(database, bob)).toBe(false);

  const [mine, timeline] = [await myPosts(database, eve), await timelineOpportunities(database, eve)];
  expect(await publishNew(database, eve, draft, now, limits)).toEqual({ is: 'blocked' });
  expect(await publishOpportunity(database, eve, created.id, draft, now, limits)).toEqual({ is: 'blocked' });
  expect(await updatePost(database, eve, own, { ...draft, title: 'Changed' }, now)).toEqual({ is: 'blocked' });
  // Nor saving it as it was.
  expect(await updatePost(database, eve, own, draft, now)).toEqual({ is: 'blocked' });
  expect(await setUpvote(database, eve, other, true, now)).toEqual({ is: 'blocked' });
  expect(await setUpvote(database, eve, upvoted, false, now)).toEqual({ is: 'blocked' });
  expect(await postToReport(database, eve, other)).toEqual({ is: 'blocked' });
  expect(await reportPost(database, eve, other, spam, now, reportLimits)).toEqual({ is: 'blocked' });

  expect(await myPosts(database, eve)).toEqual(mine);
  expect(await timelineOpportunities(database, eve)).toEqual(timeline);
  expect(await openPost(database, eve, upvoted)).toMatchObject({ upvoted: true, upvotes: 0 });
  expect(await openPost(database, eve, other)).toMatchObject({ upvoted: false, upvotes: 0 });
  expect(await reportedPosts(database, root)).toEqual([]);

  await unblock(database, root, 'Eve');
  expect(await publishNew(database, eve, draft, now, limits)).toMatchObject({ is: 'published' });
  expect(await updatePost(database, eve, own, { ...draft, title: 'Changed' }, now)).toEqual({ is: 'updated' });
  expect(await setUpvote(database, eve, upvoted, false, now)).toEqual({ is: 'saved', upvotes: 0, upvoted: false });
  expect(await reportPost(database, eve, other, spam, now, reportLimits)).toEqual({ is: 'reported' });
});

test('a blocked account can add Posts, delete its own, use its Timeline and take its data away', async () => {
  const { auth, database, visitors: [, , eveVisits], people: [root, ada, eve] } = await techie();
  const own = await posted(database, eve);
  const other = await posted(database, ada);
  await blockAuthor(database, root, { postId: own, seenEdits: 0 }, now);

  expect((await feedPage(database, { person: eve, timeZone: 'UTC', now })).posts).toMatchObject([{ id: other }]);
  expect(await addPost(database, eve, other, draft, now)).toMatchObject({ is: 'added' });
  expect(await deletePost(database, eve, own, now)).toBe('deleted');
  expect(await myPosts(database, eve)).toEqual([]);

  const created = await createOpportunity(database, eve, { ...draft, title: 'Only mine' }, now);
  if (created.is !== 'created') throw new Error('It was not created');
  await updateOpportunity(database, eve, created.id, { status: 'applied' }, now);
  expect(await openOpportunity(database, eve, created.id)).toMatchObject({ title: 'Only mine', status: 'applied' });
  expect(await personalData(auth, eveVisits.headers, now)).toMatchObject({ account: { blockedAt: now } });
});

test('a blocked account can go on using its Connected AI, and connect another', async () => {
  const auth = await createTestAuth(undefined, { readProgram: readClaude });
  const { database } = auth;
  const [root, eve] = [new Visitor(auth), new Visitor(auth)];
  await root.signIn('root@example.com', 'Root');
  await eve.signIn('eve@example.com', 'Eve');
  await setAdministrator(database, 'root@example.com', true);
  const person = (await eve.person())!;

  const before = await connect(eve, new Ai(auth));
  await blockAuthor(database, (await root.person())!, { postId: await posted(database, person), seenEdits: 0 }, now);
  expect(await isBlocked(database, person)).toBe(true);
  const after = await connect(eve, new Ai(auth, { receivesAt: 'http://127.0.0.1:8787/callback' }));
  for (const [ai, title] of [[before, 'By one'], [after, 'By another']] as const) {
    expect(await ai.use('create_opportunity', { title, application_window: { closes: { date: '2027-03-20' } } })).toMatchObject({ failed: false });
  }
  expect((await timelineOpportunities(database, person)).map(({ title }) => title)).toEqual(expect.arrayContaining(['By one', 'By another']));
});

test('nobody can do anything to a hidden Post but its author, and what was open leads to nothing', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const id = await posted(database, ada);
  await setUpvote(database, eve, id, true, now);
  expect(await postToReport(database, bob, id)).toMatchObject({ is: 'reportable' });
  await blockAuthor(database, root, { postId: id, seenEdits: 0 }, now);

  expect(await addPost(database, bob, id, draft, now)).toEqual({ is: 'not-found' });
  expect(await setUpvote(database, bob, id, true, now)).toEqual({ is: 'hidden' });
  expect(await setUpvote(database, eve, id, false, now)).toEqual({ is: 'hidden' });
  expect(await postToReport(database, bob, id)).toEqual({ is: 'not-found' });
  expect(await reportPost(database, bob, id, spam, now, reportLimits)).toEqual({ is: 'not-found' });
  expect(await timelineOpportunities(database, bob)).toEqual([]);

  await unblock(database, root, 'Ada');
  expect(await openPost(database, eve, id)).toMatchObject({ upvotes: 1, upvoted: true });
});

test('what waits while the account is being blocked is not done afterwards', async () => {
  const { database, people: [, ada, eve] } = await techie();
  const [own, other] = [await posted(database, eve), await posted(database, ada)];
  const trying: Promise<unknown>[] = [];
  await database.transaction(async (blocking) => {
    await lockAccount(blocking, eve.id);
    trying.push(
      publishNew(database, eve, draft, now, limits),
      updatePost(database, eve, own, { ...draft, title: 'Changed' }, now),
      setUpvote(database, eve, other, true, now),
      reportPost(database, eve, other, spam, now, reportLimits),
    );
    await vi.waitFor(async () => {
      const { rows } = await database.execute(sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`);
      expect(rows).toHaveLength(4);
    });
    await setBlocked(blocking, eve.id, now);
  });
  expect(await Promise.all(trying)).toEqual(Array(4).fill({ is: 'blocked' }));
  expect(await myPosts(database, eve)).toMatchObject([{ id: own, title: draft.title }]);
  expect(await openPost(database, null, other)).toMatchObject({ upvotes: 0 });
});

test('what was on its way when the account is blocked is either from before or not done', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const own = await posted(database, eve);
  const ids: string[] = [];
  for (let index = 0; index < 8; index += 1) ids.push(await posted(database, ada, { title: `Post ${index}` }));
  for (const id of ids.slice(0, 4)) for (const person of [eve, bob]) await setUpvote(database, person, id, true, now);

  const [blocked, , ...done] = await Promise.all([
    blockAuthor(database, root, { postId: own, seenEdits: 0 }, now),
    blockAuthor(database, root, { postId: own, seenEdits: 0 }, now),
    ...ids.toReversed().map((id, index) => setUpvote(database, eve, id, index % 3 > 0, now)),
    ...ids.map((id) => setUpvote(database, bob, id, true, now)),
    ...ids.map(() => publishNew(database, eve, draft, now, limits)),
    ...ids.map((_, index) => updatePost(database, eve, own, { ...draft, title: `Edited ${index}` }, now)),
    ...ids.map((id) => reportPost(database, eve, id, spam, now, reportLimits)),
    deletePost(database, ada, ids[7]!, now),
  ]);
  expect(['done', 'changed']).toContain(blocked);
  if (blocked === 'changed') {
    const edits = done.filter((one) => typeof one === 'object' && one.is === 'updated').length;
    expect(await blockAuthor(database, root, { postId: own, seenEdits: edits }, now)).toBe('done');
  }

  const left = ids.slice(0, 7);
  const upvotes = async () => Promise.all(left.map(async (id) => (await openPost(database, null, id))!.upvotes));
  expect(await upvotes()).toEqual(left.map(() => 1));
  const theirs = await Promise.all(left.map(async (id) => Number((await openPost(database, eve, id))!.upvoted)));
  expect((await feedPage(database, { person: null, timeZone: 'UTC', now })).posts.map(({ author }) => author)).toEqual(left.map(() => 'Ada'));

  // Blocking and unblocking at once with Upvotes of others leaves the numbers right.
  await Promise.all([unblock(database, root, 'Eve'), ...left.map((id) => setUpvote(database, bob, id, false, now))]);
  expect(await upvotes()).toEqual(theirs);
});

test('the person is told once at the top of "My Posts" until they close it, and again if they are blocked again', async () => {
  const { database, people: [root, ada, eve] } = await techie();
  const id = await posted(database, ada);
  expect(await seesBlockNotice(database, ada)).toBe(false);
  await blockAuthor(database, root, { postId: id, seenEdits: 0 }, now);
  expect(await seesBlockNotice(database, ada)).toBe(true);
  expect(await seesBlockNotice(database, eve)).toBe(false);
  await closeBlockNotice(database, eve, now);
  expect(await seesBlockNotice(database, ada)).toBe(true);
  await closeBlockNotice(database, ada, now);
  expect(await seesBlockNotice(database, ada)).toBe(false);
  // Blocking who already is does not say it again.
  await blockAuthor(database, root, { postId: id, seenEdits: 0 }, later(1));
  expect(await seesBlockNotice(database, ada)).toBe(false);

  await unblock(database, root, 'Ada');
  await blockAuthor(database, root, { postId: id, seenEdits: 0 }, later(2));
  expect(await seesBlockNotice(database, ada)).toBe(true);
  // Once it is over there is nothing to tell, even if they never closed it.
  await unblock(database, root, 'Ada');
  expect(await seesBlockNotice(database, ada)).toBe(false);
  expect(await notices(database, ada)).toEqual([]);
});

test('the Reports about hidden Posts stop waiting, and wait again if the account is unblocked', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const [first, second] = [await posted(database, ada), await posted(database, ada)];
  for (const id of [first, second]) await reportPost(database, bob, id, spam, now, reportLimits);
  await reportPost(database, bob, await posted(database, eve), spam, now, reportLimits);
  expect(await postsToReview(database, root)).toBe(3);
  const before = await reportedPosts(database, root);

  await blockAuthor(database, root, { postId: first, seenEdits: 0 }, now);
  expect(await postsToReview(database, root)).toBe(1);
  // The daily email counts the same.
  expect(await postsWaiting(database)).toBe(1);
  expect(await reportedPosts(database, root)).toMatchObject([{ post: { author: 'Eve' }, canBlock: true }]);
  await unblock(database, root, 'Ada');
  expect(await reportedPosts(database, root)).toEqual(before);
});

test('the Administrator finds who is blocked by their Public Name, the last one first, also without Posts or Reports', async () => {
  const { auth, database, visitors: [, adaVisits], people: [root, ada, eve] } = await techie();
  const [ofAda, ofEve] = [await posted(database, ada), await posted(database, eve)];
  await posted(database, eve);
  await blockAuthor(database, root, { postId: ofAda, seenEdits: 0 }, now);
  await blockAuthor(database, root, { postId: ofEve, seenEdits: 0 }, later(1));
  await deletePost(database, ada, ofAda, now);
  await changePublicName(auth, adaVisits.headers, 'Ada Again', now);
  // Exactly that: neither their email nor anything of their Timeline.
  expect(await blockedAccounts(database, root)).toEqual([
    { id: eve.id, publicName: 'Eve', blockedAt: later(1), posts: 2 },
    { id: ada.id, publicName: 'Ada Again', blockedAt: now, posts: 0 },
  ]);
});

test('nobody with the mark is blocked, oneself included, and who is blocked is not given it', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const [own, ofAda, ofEve] = [await posted(database, root), await posted(database, ada), await posted(database, eve)];
  await setAdministrator(database, 'ada@example.com', true);
  for (const id of [own, ofAda, ofEve]) await reportPost(database, bob, id, spam, now, reportLimits);
  expect((await reportedPosts(database, root))!.map(({ canBlock }) => canBlock)).toEqual([false, false, true]);
  for (const postId of [own, ofAda]) expect(await blockAuthor(database, root, { postId, seenEdits: 0 }, now)).toBe('administrator');
  expect(await blockedAccounts(database, root)).toEqual([]);

  await blockAuthor(database, root, { postId: ofEve, seenEdits: 0 }, now);
  expect(await setAdministrator(database, 'eve@example.com', true)).toBe('blocked');
  expect(await reportedPosts(database, eve)).toBeNull();
  await setAdministrator(database, 'ada@example.com', false);
  expect(await blockAuthor(database, root, { postId: ofAda, seenEdits: 0 }, now)).toBe('done');
});

test('the Administrator blocks because of what they saw, and nobody else blocks, unblocks or learns who is', async () => {
  const { database, people: [root, ada, eve, bob] } = await techie();
  const id = await posted(database, ada);
  await updatePost(database, ada, id, { ...draft, title: 'A right one' }, now);
  expect(await blockAuthor(database, root, { postId: id, seenEdits: 0 }, now)).toBe('changed');
  expect(await blockAuthor(database, root, { postId: 'never-existed', seenEdits: 0 }, now)).toBe('gone');
  expect(await blockAuthor(database, bob, { postId: id, seenEdits: 1 }, now)).toBe('not-found');
  expect(await isBlocked(database, ada)).toBe(false);

  await reportPost(database, bob, id, { ...spam, seenEdits: 1 }, now, reportLimits);
  const [seen] = (await reportedPosts(database, root))!;
  await blockAuthor(database, root, { postId: id, seenEdits: 1 }, now);
  for (const person of [ada, eve]) {
    expect(await blockedAccounts(database, person)).toBeNull();
    expect(await unblockAccount(database, person, ada.id)).toBe('not-found');
  }
  expect(await isBlocked(database, ada)).toBe(true);
  // What was open in another tab can still be decided.
  expect(await dismissReports(database, root, { postId: id, seenEdits: 1, reports: seen!.reports.map((one) => one.id) })).toBe('done');
  expect(await takeDownPost(database, root, { postId: id, seenEdits: 1, reason: 'spam', words: '' }, now)).toEqual({ is: 'done' });
  expect(await notices(database, ada)).toHaveLength(1);
});

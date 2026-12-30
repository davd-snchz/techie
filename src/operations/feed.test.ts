import { eq } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { Database } from '@/database/client';
import { post } from '@/database/schema';
import { alreadyHad } from '@/rules/feed-page';
import { wholeFeed, type FeedSearch } from '@/rules/feed-search';
import { readOpportunity, type OpportunityDraft } from '@/rules/opportunity';
import { addPost } from './add-post';
import { deletePost, feedPage, forgetDeletedPosts, myPosts, openPost, originalOf, postOf, postWithLink, publishable, publishNew, publishOpportunity, updatePost, type FeedAsked, type Post, type Published } from './feed';
import { createOpportunity, deleteOpportunity, insertOpportunity, openOpportunity, timelineOpportunities, updateOpportunity, type Opportunity } from './opportunities';
import { deleteAccount, personalData } from './personal-data';
import { changePublicName } from './settings';
import type { Person } from './sign-in';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const hour = 60 * 60 * 1000;
const later = (hours: number) => new Date(now.getTime() + hours * hour);
const limits = { postsPerDay: 10 };

const day = (date: string) => ({ date });
const closing = (date: string) => ({ applicationWindow: { opens: null, closes: day(date) }, event: null });
const draft = {
  title: 'Beca Aurora',
  applicationWindow: { opens: day('2027-03-10'), closes: { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' } },
  event: { starts: day('2027-04-01'), ends: null },
  link: 'https://example.com/aurora',
  category: 'scholarship',
  mode: 'in-person',
  place: 'Madrid',
  description: 'Bring:\n\n- a laptop',
};

/** The id of a new Opportunity, which has to be right. */
async function created(database: Database, person: Person, given: Partial<OpportunityDraft> = {}) {
  const result = await createOpportunity(database, person, { ...draft, ...given }, now);
  if (result.is !== 'created') throw new Error('It was not created');
  return result.id;
}

const idOf = (published: Published) => {
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  return published.id;
};

/** The id of the Post of a new Opportunity. */
async function posted(database: Database, person: Person, given: Partial<OpportunityDraft> = {}, at = now) {
  return idOf(await publishNew(database, person, { ...draft, ...given }, at, { postsPerDay: 1000 }));
}

test('a Post is a copy of an Opportunity as its preview says, and later changes to it never reach the Post', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada);
  await updateOpportunity(database, ada, id, { status: 'applied' }, now);

  const postId = idOf(await publishOpportunity(database, ada, id, { ...draft, title: 'Beca Aurora 2027' }, now, limits));
  expect(postId).not.toBe(id);
  const post = { ...draft, id: postId, title: 'Beca Aurora 2027', author: 'Ada', publishedAt: now, editedAt: null, mine: false, upvotes: 0, upvoted: false };
  // Exactly that: neither its Status nor whose it is.
  expect(await openPost(database, null, postId)).toEqual(post);
  expect(await openPost(database, ada, postId)).toEqual({ ...post, mine: true });
  expect(await openOpportunity(database, ada, id)).toMatchObject({ title: 'Beca Aurora', status: 'applied' });

  await updateOpportunity(database, ada, id, { title: 'Another one', link: null }, later(1));
  expect(await openPost(database, null, postId)).toEqual(post);
  expect(await deleteOpportunity(database, ada, id)).toBe('deleted');
  expect(await openPost(database, null, postId)).toEqual(post);
  expect(await openPost(database, null, 'never-existed')).toBeNull();
});

test('what has passed when counted as pending is not published, whatever its Status', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await created(database, ada, { ...closing('2027-03-05'), event: draft.event });
  await updateOpportunity(database, ada, id, { status: 'applied' }, now);

  const asItIs = { ...draft, ...closing('2027-03-05') };
  expect(await publishOpportunity(database, ada, id, asItIs, now, limits)).toEqual({ is: 'wrong', problems: [{ field: 'closes', code: 'has-passed' }] });
  // Nor with other dates in the preview: it is the Opportunity that has passed.
  expect(await publishOpportunity(database, ada, id, draft, now, limits)).toEqual({ is: 'passed' });

  const ahead = await created(database, ada);
  await updateOpportunity(database, ada, ahead, { status: 'discarded' }, now);
  expect(await publishOpportunity(database, ada, ahead, asItIs, now, limits)).toMatchObject({ is: 'wrong' });
  expect(await publishOpportunity(database, ada, ahead, draft, now, limits)).toMatchObject({ is: 'published' });
});

test("nobody publishes someone else's Opportunity, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await created(database, ada);
  expect(await publishOpportunity(database, eve, id, draft, now, limits)).toEqual({ is: 'not-found' });
  expect(await publishOpportunity(database, eve, 'never-existed', draft, now, limits)).toEqual({ is: 'not-found' });
  expect(await postOf(database, eve, id)).toBeNull();
});

test('an Opportunity has one Post, also when it is published many times at once', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await created(database, ada);
  expect(await postOf(database, ada, id)).toBeNull();

  const all = await Promise.all(Array.from({ length: 8 }, () => publishOpportunity(database, ada, id, draft, now, limits)));
  const [postId, ...others] = all.filter(({ is }) => is === 'published').map(idOf);
  expect(others).toEqual([]);
  expect(all.filter(({ is }) => is !== 'published')).toEqual(Array(7).fill({ is: 'already-published', id: postId }));
  expect(await postOf(database, ada, id)).toBe(postId);
  expect(await postOf(database, eve, id)).toBeNull();
});

test('a copy of a Post leads to the original instead of being published, until that one has passed or is deleted', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const add = async (postId: string) => {
    const added = await addPost(database, eve, postId, draft, now);
    if (added.is !== 'added') throw new Error('It was not added');
    return (await openOpportunity(database, eve, added.id))!;
  };
  const publish = ({ id }: Opportunity, at = now) => publishOpportunity(database, eve, id, draft, at, limits);

  const postId = await posted(database, ada, closing('2027-03-10'));
  const copy = await add(postId);
  expect(await originalOf(database, eve, copy, now)).toEqual({ id: postId, hidden: false });
  expect(await publish(copy)).toEqual({ is: 'copy-of', id: postId });
  expect(await publishable(database, eve, now)).toMatchObject([{ id: copy.id, postId: null, original: { id: postId, hidden: false } }]);

  const passed = later(24 * 5);
  expect(await originalOf(database, eve, copy, passed)).toBeNull();
  expect(await publishable(database, eve, passed)).toMatchObject([{ id: copy.id, postId: null, original: null }]);
  const own = idOf(await publish(copy, passed));
  // From then on it is as any other that has its own Post.
  expect(await publish(copy, passed)).toEqual({ is: 'already-published', id: own });
  expect(await publishable(database, eve, passed)).toMatchObject([{ id: copy.id, postId: own, original: null }]);

  const another = await posted(database, ada);
  const second = await add(another);
  await database.delete(post).where(eq(post.id, another));
  const alone = (await openOpportunity(database, eve, second.id))!;
  expect(await originalOf(database, eve, alone, now)).toBeNull();
  expect(await publish(alone)).toMatchObject({ is: 'published' });
});

test('a person publishes up to 10 Posts in 24 hours, also at once, and nobody else is affected', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const ids = await Promise.all(Array.from({ length: 9 }, () => created(database, ada)));
  const all = await Promise.all([
    ...ids.map((id) => publishOpportunity(database, ada, id, draft, now, limits)),
    ...ids.map(() => publishNew(database, ada, draft, now, limits)),
  ]);
  expect(all.filter(({ is }) => is === 'published')).toHaveLength(10);
  expect(all.filter(({ is }) => is === 'too-many')).toHaveLength(8);
  // What could not be published was not saved either.
  const savedToo = all.slice(9).filter(({ is }) => is === 'published').length;
  expect(await timelineOpportunities(database, ada)).toHaveLength(9 + savedToo);

  expect(await publishNew(database, eve, draft, now, limits)).toMatchObject({ is: 'published' });
  expect(await publishNew(database, ada, draft, later(23.9), limits)).toEqual({ is: 'too-many' });
  expect(await publishNew(database, ada, draft, later(24), limits)).toMatchObject({ is: 'published' });
});

test('one that is created to publish it is saved in the Timeline too, and both or none', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = idOf(await publishNew(database, ada, draft, now, limits));
  const [own, ...others] = await timelineOpportunities(database, ada);
  expect(others).toEqual([]);
  expect(own).toEqual({ ...draft, id: own!.id, status: 'pending', addedByAi: null, editedByAi: null, fromFeed: null, textFromFeed: false });
  expect(await postOf(database, ada, own!.id)).toBe(id);

  const wrong = await publishNew(database, ada, { ...draft, ...closing('2027-03-05'), title: 'Late' }, now, limits);
  expect(wrong).toEqual({ is: 'wrong', problems: [{ field: 'closes', code: 'has-passed' }] });
  expect(await timelineOpportunities(database, ada)).toHaveLength(1);
});

/** The titles of the Feed, page by page, for someone in a zone. */
async function pagesOf(database: Database, asked: Partial<FeedAsked> = {}) {
  const pages: Post[][] = [];
  for (let more = true; more; ) {
    const had = alreadyHad(asked.search?.order ?? 'newest', pages.flat());
    const page = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now, ...asked, ...had });
    pages.push(page.posts);
    more = page.more;
  }
  return pages.map((page) => page.map(({ title }) => title));
}

test('the Feed has the newest first, twenty at a time, and what is published meanwhile neither repeats nor hides one', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  expect(await pagesOf(database)).toEqual([[]]);

  const titles = Array.from({ length: 45 }, (_, index) => `Post ${index}`);
  // Several at the same moment, as a program could do.
  for (const [index, title] of titles.entries()) await posted(database, ada, { title }, later(Math.floor(index / 3)));
  const pages = await pagesOf(database);
  expect(pages.map((page) => page.length)).toEqual([20, 20, 5]);
  expect(pages.flat()).toEqual(titles.toReversed());

  const first = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now });
  await posted(database, ada, { title: 'Newer' }, later(50));
  const second = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now, after: first.posts.at(-1)! });
  expect(second.posts.map(({ title }) => title)).toEqual(pages[1]);
});

test('with exactly twenty there are no more', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  for (let index = 0; index < 20; index += 1) await posted(database, ada);
  expect((await pagesOf(database)).map((page) => page.length)).toEqual([20]);
});

test('a Post leaves the Feed when it passes for whoever looks, and its address still has it', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const yesterday = new Date('2027-03-05T10:00:00Z');
  const event = { starts: day('2027-04-01'), ends: null };
  const passed = await posted(database, ada, { title: 'Closed yesterday', ...closing('2027-03-05'), event }, yesterday);
  await posted(database, ada, { title: 'Closes today', ...closing('2027-03-06') }, yesterday);
  await posted(database, ada, { title: 'Under way', applicationWindow: null, event: { starts: day('2027-03-05'), ends: day('2027-03-08') } }, yesterday);
  const timed = { date: '2027-03-06', time: '14:00', timeZone: 'America/New_York' };
  await posted(database, ada, { title: 'Closed an hour ago', applicationWindow: { opens: null, closes: timed }, event: null }, yesterday);

  const seenFrom = async (timeZone: string) => (await pagesOf(database, { timeZone })).flat().toSorted();
  expect(await seenFrom('Europe/Madrid')).toEqual(['Closes today', 'Under way']);
  expect(await seenFrom('Pacific/Auckland')).toEqual(['Under way']);
  expect(await seenFrom('America/New_York')).toEqual(['Closes today', 'Under way']);
  // 09:00 of 6 March in Madrid is still 5 March anywhere on Earth.
  expect((await pagesOf(database, { timeZone: 'Etc/GMT+12', now: new Date('2027-03-06T08:00:00Z') })).flat()).toHaveLength(4);
  expect(await openPost(database, null, passed)).toMatchObject({ title: 'Closed yesterday' });
});

test('without knowing the zone, the Feed gives what may have passed too, and twenty that have not anywhere', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  for (let index = 0; index < 21; index += 1) await posted(database, ada, { title: 'Ahead', ...closing('2027-05-01') }, later(-2));
  await posted(database, ada, { title: 'Today', ...closing('2027-03-06') }, later(-1));
  await posted(database, ada, { title: 'Yesterday', ...closing('2027-03-05') }, later(-30));

  const page = await feedPage(database, { person: null, timeZone: null, now });
  expect(page.posts.map(({ title }) => title)).toEqual(['Today', ...Array<string>(20).fill('Ahead')]);
  expect(page.more).toBe(true);
});

test('nothing private leaves with the Feed or with a Post', async () => {
  const { auth, database, visitors: [adaVisits], people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const read = readOpportunity(draft, ada.timeZone);
  if (read.is === 'wrong') throw new Error('The draft is wrong');
  const byAi = { ...read.opportunity, status: 'pending', addedByAi: { name: 'Some AI', at: now } } as const;
  const { id } = await insertOpportunity(database, ada, byAi, now);
  const postId = idOf(await publishOpportunity(database, ada, id, draft, now, limits));
  await updateOpportunity(database, ada, id, { status: 'discarded' }, now);

  for (const person of [null, eve]) {
    const { posts } = await feedPage(database, { person, timeZone: 'Europe/Madrid', now });
    const given = [...posts, await openPost(database, person, postId), await postWithLink(database, person, draft.link, now)];
    expect(given).toHaveLength(3);
    for (const one of given) {
      expect(Object.keys(one!).toSorted()).toEqual(
        ['applicationWindow', 'author', 'category', 'description', 'editedAt', 'event', 'id', 'link', 'mine', 'mode', 'place', 'publishedAt', 'title', 'upvoted', 'upvotes'],
      );
      expect(one).toMatchObject({ author: 'Ada', mine: false });
    }
    for (const secret of [ada.id, id, ada.email, 'discarded', 'Some AI']) expect(JSON.stringify(given)).not.toContain(secret);
  }

  expect(await changePublicName(auth, adaVisits.headers, 'Lovelace', now)).toBe('changed');
  expect(await openPost(database, null, postId)).toMatchObject({ author: 'Lovelace' });
});

test('the same link in a Post that is still ahead is found, however it is written', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const find = async (link: string | null, person: Person = eve) => (await postWithLink(database, person, link, now))?.title ?? null;
  await posted(database, ada, { title: 'Passed', ...closing('2027-03-05') }, new Date('2027-03-01T10:00:00Z'));
  expect(await find('https://example.com/aurora')).toBeNull();

  await posted(database, ada, { title: 'Ahead' });
  await posted(database, ada, { title: 'Without a link', link: null });
  for (const link of ['https://example.com/aurora', ' http://www.example.com/aurora/ ']) expect(await find(link)).toBe('Ahead');
  // Also for its author, who may have it twice.
  expect(await find('https://example.com/aurora', ada)).toBe('Ahead');
  for (const link of ['https://example.com/other', 'not a link', '', null]) expect(await find(link)).toBeNull();
});

test('a link as long as they can be is published and found', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  // Letters that an address writes with six characters each, and that do not repeat, so nothing makes it shorter.
  const link = 'https://example.com/' + Array.from({ length: 1980 }, (_, index) => String.fromCodePoint(0x4e00 + ((index * 7919) % 20_000))).join('');
  const id = await posted(database, ada, { link });
  expect(await postWithLink(database, ada, link, now)).toMatchObject({ id });
});

test('what a person can choose to publish is what has not passed, the last one first, with the Post it already has', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  expect(await publishable(database, ada, now)).toEqual([]);
  const applied = await created(database, ada, { title: 'Closed', ...closing('2027-03-05'), event: draft.event });
  await updateOpportunity(database, ada, applied, { status: 'applied' }, now);
  const published = await created(database, ada, { title: 'Published' });
  const postId = idOf(await publishOpportunity(database, ada, published, draft, now, limits));
  await created(database, eve);
  const last = await createOpportunity(database, ada, { ...draft, title: 'Last' }, later(1));

  const list = await publishable(database, ada, now);
  expect(list.map(({ title, postId }) => [title, postId])).toEqual([['Last', null], ['Published', postId]]);
  expect(last).toMatchObject({ id: list[0]!.id });
});

test('deleting the account removes its Posts from the Feed and from their addresses, and nobody else is touched', async () => {
  const { auth, database, visitors: [adaVisits], people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  await posted(database, eve, { title: 'Of Eve' });

  expect(await deleteAccount(auth, adaVisits.headers, ada.id)).toMatchObject({ is: 'deleted' });
  expect(await openPost(database, null, id)).toBeNull();
  expect(await pagesOf(database)).toEqual([['Of Eve']]);
});

/** The titles that a search of the Feed finds, in the order of their names. */
const found = async (database: Database, search: Partial<FeedSearch>) =>
  (await pagesOf(database, { search: { ...wholeFeed, ...search } })).flat().toSorted();

test('a search finds each word in the title, the description or the place, without accents or capitals', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const plain = { place: null, description: null };
  await posted(database, ada, { ...plain, title: 'Beca de Investigación' });
  await posted(database, ada, { ...plain, title: 'Summer school', place: 'MÁLAGA' });
  await posted(database, ada, { ...plain, title: 'Hackathon', description: 'En Malaga.\nTraed (node.js) y C++; más en https://example.com/bases' });
  await posted(database, ada, { ...plain, title: 'Of the link', link: 'https://nowhere.example' });

  expect(await found(database, { text: 'investigacion' })).toEqual(['Beca de Investigación']);
  expect(await found(database, { text: 'málaga' })).toEqual(['Hackathon', 'Summer school']);
  expect(await found(database, { text: 'MALAGA hack' })).toEqual(['Hackathon']);
  for (const text of ['js', 'Node.JS', 'c++', 'bases', 'example.com/ba', 'traed']) expect(await found(database, { text }), text).toEqual(['Hackathon']);
  // A letter alone is a whole word, or almost everything would have it.
  expect(await found(database, { text: 'c' })).toEqual(['Hackathon']);
  expect(await found(database, { text: 'i' })).toEqual([]);
  // Neither the link nor the author, and all the words have to be there.
  for (const text of ['nowhere', 'ada', 'beca malaga', 'scholarship', '#scholarship']) expect(await found(database, { text }), text).toEqual([]);
  // What would mean something else to the database is only words.
  for (const text of ["' | beca", "hack' & !x", 'beca:*A', '\\', '%', '\0']) await expect(found(database, { text }), text).resolves.toBeDefined();
});

test.each([
  ['Japanese', '東京ハッカソン グループ', ['東京', 'グループ', 'グル']],
  ['Hindi', 'हिन्दी प्रतियोगिता', ['हिन्दी', 'प्रतियोगिता', 'प्रति']],
  ['Arabic with its vowels', 'مُسَابَقَة البرمجة', ['مُسَابَقَة', 'مسابقة', 'البرمجة']],
  ['Spanish', 'Investigación en Málaga, 1ª edición', ['investigacion', 'málaga', 'MALAGA', '1ª', 'edicion']],
  ['English', "The Zoë Café's R&D hackathon", ['zoe', 'café', 'r', 'hack']],
])('a Post in %s is found by its own words', async (_, title, words) => {
  const { database, people: [ada] } = await techieWith('Ada');
  await posted(database, ada, { title });
  for (const text of words) expect(await found(database, { text }), text).toEqual([title]);
});

test('an edited Post is found by what it says now', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await posted(database, ada, { title: 'Old name', category: 'job' });
  await updatePost(database, ada, id, { ...draft, title: 'New name', category: 'talk' }, now);
  expect(await found(database, { text: 'old' })).toEqual([]);
  expect(await found(database, { category: 'job' })).toEqual([]);
  expect(await found(database, { text: 'new', category: 'talk' })).toEqual(['New name']);
});

test('the Category and the mode combine with the words, and what is both in person and online is in each mode', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  await posted(database, ada, { title: 'Job here', category: 'job', mode: 'in-person' });
  await posted(database, ada, { title: 'Job online', category: 'job', mode: 'online' });
  await posted(database, ada, { title: 'Job of both', category: 'job', mode: 'both' });
  await posted(database, ada, { title: 'Talk online', category: 'talk', mode: 'online' });
  await posted(database, ada, { title: 'Nothing else', category: null, mode: null });

  expect(await found(database, { category: 'job' })).toEqual(['Job here', 'Job of both', 'Job online']);
  expect(await found(database, { mode: 'online' })).toEqual(['Job of both', 'Job online', 'Talk online']);
  expect(await found(database, { mode: 'in-person' })).toEqual(['Job here', 'Job of both']);
  expect(await found(database, { category: 'job', mode: 'online', text: 'online' })).toEqual(['Job online']);
  expect(await found(database, { category: 'talk', mode: 'in-person' })).toEqual([]);
  expect(await found(database, {})).toHaveLength(5);
});

test('a search goes on twenty at a time with the newest first, without what has passed, however far apart they are', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const talk = { category: 'talk', description: 'Something rare' } as const;
  const titles = Array.from({ length: 25 }, (_, index) => `Talk ${index}`);
  for (const [index, title] of titles.entries()) await posted(database, ada, { ...talk, title }, later(index - 100));
  await posted(database, ada, { ...talk, title: 'Closed', ...closing('2027-03-05') }, later(-50));
  // More of the others than what is looked at one by one.
  const many = Array.from({ length: 1200 }, (_, index) => ({ id: `other-${index}`, userId: ada.id, title: 'Job', category: 'job' as const, closesOn: '2027-05-01', publishedAt: now }));
  await database.insert(post).values(many);

  const search = { ...wholeFeed, text: 'rare', category: 'talk' } as const;
  const pages = await pagesOf(database, { search });
  expect(pages.map((page) => page.length)).toEqual([20, 5]);
  expect(pages.flat()).toEqual(titles.toReversed());
});

const mostVoted: FeedSearch = { ...wholeFeed, order: 'most-voted' };

/** Many Posts of a person with these Upvotes, which nobody gave: only the number matters. */
async function withUpvotes(database: Database, { id: userId }: Person, given: (Partial<typeof post.$inferInsert> & { title: string; upvotes: number })[]) {
  const rows = given.map((one, index) => ({ closesOn: '2027-05-01', publishedAt: later(index - given.length), ...one, id: `post-${one.title.replaceAll(' ', '-')}`, userId }));
  await database.insert(post).values(rows);
}

test('by Upvotes the most voted go first, however old they are, and ties go to the newest', async () => {
  const { database, people: [ada, eve, bob] } = await techieWith('Ada', 'Eve', 'Bob');
  const old = await posted(database, ada, { title: 'Old, with two' }, later(-500));
  const one = await posted(database, ada, { title: 'With one' }, later(-3));
  const newer = await posted(database, ada, { title: 'Newer, with one' }, later(-2));
  await posted(database, ada, { title: 'With none' }, later(-1));
  for (const [person, id] of [[eve, old], [bob, old], [eve, one], [eve, newer]] as const) await setUpvote(database, person, id, true, now);

  expect(await pagesOf(database, { search: mostVoted })).toEqual([['Old, with two', 'Newer, with one', 'With one', 'With none']]);
  expect((await pagesOf(database)).flat()[0]).toBe('With none');
  await setUpvote(database, bob, old, false, now);
  expect(await pagesOf(database, { search: mostVoted })).toEqual([['Newer, with one', 'With one', 'Old, with two', 'With none']]);
});

test('by Upvotes the Feed goes on twenty at a time, also in a search, without what has passed', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const passed = Array.from({ length: 1100 }, (_, index) => ({ title: `Passed ${index}`, upvotes: 1000, closesOn: '2027-03-01', category: 'talk' as const }));
  // More of the others than what is looked at one by one.
  const jobs = Array.from({ length: 1100 }, (_, index) => ({ title: `Job ${index}`, upvotes: 500, category: 'job' as const }));
  const talks = Array.from({ length: 45 }, (_, index) => ({ title: `Talk ${index}`, upvotes: Math.floor(index / 3), category: 'talk' as const }));
  await withUpvotes(database, ada, [...passed, ...jobs, ...talks]);

  const pages = await pagesOf(database, { search: { ...mostVoted, category: 'talk' } });
  expect(pages.map((page) => page.length)).toEqual([20, 20, 5]);
  expect(pages.flat()).toEqual(talks.map(({ title }) => title).toReversed());
  const { posts, more } = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now, search: mostVoted });
  expect([posts.length, more, posts[0]!.title]).toEqual([20, true, 'Job 1099']);
});

test('nobody misses a Post nor has it twice because of the Upvotes that are given while they read', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const names = Array.from({ length: 50 }, (_, index) => `Post ${index}`);
  await withUpvotes(database, ada, names.map((title, index) => ({ title, upvotes: 100 - index })));
  const change = (title: string, upvotes: number) => database.update(post).set({ upvotes }).where(eq(post.title, title));

  const had: Post[] = [];
  const next = async () => {
    const page = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now, search: mostVoted, ...alreadyHad('most-voted', had) });
    had.push(...page.posts);
    return page.posts.map(({ title }) => title);
  };
  await next();
  // One that they had falls under where they are, and one that they did not have rises over it.
  await change('Post 3', 0);
  await change('Post 45', 500);
  expect((await next())[0]).toBe('Post 45');
  await change('Post 49', 1000);
  await change('Post 45', 0);
  await next();
  expect(had.map(({ title }) => title).toSorted()).toEqual(names.toSorted());
});

test('by Upvotes there is an end also for whoever has more than what is said one by one', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  await withUpvotes(database, ada, Array.from({ length: 1050 }, (_, index) => ({ title: `Post ${index}`, upvotes: index % 7 })));
  const titles = (await pagesOf(database, { search: mostVoted })).flat();
  expect(titles).toHaveLength(1050);
  expect(new Set(titles).size).toBe(1050);
});

test('without knowing the zone, by Upvotes the Feed also gives twenty that have not passed anywhere', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const today = Array.from({ length: 90 }, (_, index) => ({ title: `Today ${index}`, upvotes: 9, closesOn: '2027-03-06' }));
  const ahead = Array.from({ length: 21 }, (_, index) => ({ title: `Ahead ${index}`, upvotes: 1 }));
  await withUpvotes(database, ada, [...today, ...ahead]);
  const page = await feedPage(database, { person: null, timeZone: null, now, search: mostVoted });
  expect([page.posts.length, page.more]).toEqual([110, true]);
  expect(new Set(page.posts.map(({ id }) => id)).size).toBe(110);
});

test('editing a Post changes only what it says, keeps when it was published and says when it was edited', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const own = await created(database, ada);
  const id = idOf(await publishOpportunity(database, ada, own, draft, now, limits));
  await posted(database, ada, { title: 'Newer' }, later(1));

  const changes = { ...draft, title: 'Beca Aurora, second round', ...closing('2027-05-10'), link: 'https://example.com/second', place: null };
  expect(await updatePost(database, ada, id, changes, later(2))).toEqual({ is: 'updated' });
  const edited = { ...changes, id, author: 'Ada', publishedAt: now, editedAt: later(2), mine: true, upvotes: 0, upvoted: false };
  expect(await openPost(database, ada, id)).toEqual(edited);
  // It stays in its place of the Feed, and the Opportunity as it was.
  expect(await pagesOf(database)).toEqual([['Newer', 'Beca Aurora, second round']]);
  expect(await openOpportunity(database, ada, own)).toMatchObject({ title: 'Beca Aurora', place: 'Madrid' });
  expect(await postOf(database, ada, own)).toBe(id);
  // The link that is compared is the new one.
  expect(await postWithLink(database, ada, 'https://example.com/second', now)).toMatchObject({ id });
  expect(await postWithLink(database, ada, draft.link, now)).toMatchObject({ title: 'Newer' });

  // Saving it again with nothing changed is not editing it.
  expect(await updatePost(database, ada, id, changes, later(3))).toEqual({ is: 'updated' });
  expect(await openPost(database, ada, id)).toEqual(edited);
});

test('an edit judges only what it changes, and says what is wrong in it', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const id = await posted(database, ada);
  // From before a place had a maximum.
  const place = 'A very long street, '.repeat(20).trim();
  await database.update(post).set({ place }).where(eq(post.id, id));

  expect(await updatePost(database, ada, id, { ...draft, title: 'Corrected', place }, now)).toEqual({ is: 'updated' });
  expect(await updatePost(database, ada, id, { ...draft, title: '', place: `${place}!` }, now)).toEqual({
    is: 'wrong',
    problems: [{ field: 'title', code: 'title-missing' }, { field: 'place', code: 'place-too-long' }],
  });
  expect(await openPost(database, ada, id)).toMatchObject({ title: 'Corrected', place });
});

test('a Post that has passed can be corrected, comes back with its right date, and leaves with a date that has passed', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const passed = { ...draft, ...closing('2027-03-05') };
  const id = await posted(database, ada, passed, new Date('2027-03-05T10:00:00Z'));
  await posted(database, eve, { title: 'Of Eve' });
  expect(await pagesOf(database)).toEqual([['Of Eve']]);

  expect(await updatePost(database, ada, id, { ...passed, title: 'Still passed' }, now)).toEqual({ is: 'updated' });
  expect(await openPost(database, null, id)).toMatchObject({ title: 'Still passed' });
  expect(await pagesOf(database)).toEqual([['Of Eve']]);

  expect(await updatePost(database, ada, id, { ...passed, title: 'Back', ...closing('2027-03-15') }, now)).toEqual({ is: 'updated' });
  // Where it was published, not at the top.
  expect(await pagesOf(database)).toEqual([['Of Eve', 'Back']]);

  expect(await updatePost(database, ada, id, { ...passed, title: 'It had closed' }, now)).toEqual({ is: 'updated' });
  expect(await pagesOf(database)).toEqual([['Of Eve']]);
});

test("nobody edits someone else's Post, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  const before = await openPost(database, null, id);
  expect(await updatePost(database, eve, id, { ...draft, title: 'Of Eve now' }, now)).toEqual({ is: 'not-found' });
  // Nor learns anything from what is wrong.
  expect(await updatePost(database, eve, id, { ...draft, title: '' }, now)).toEqual({ is: 'not-found' });
  expect(await updatePost(database, ada, 'never-existed', draft, now)).toEqual({ is: 'not-found' });
  expect(await openPost(database, null, id)).toEqual(before);
});

test('deleting a Post is for good, and leaves its Opportunity as it was, ready to be published again', async () => {
  const { database, people: [ada] } = await techieWith('Ada');
  const own = await created(database, ada);
  const id = idOf(await publishOpportunity(database, ada, own, draft, now, limits));
  await posted(database, ada, { title: 'Another one' });

  expect(await deletePost(database, ada, id, now)).toBe('deleted');
  expect(await openPost(database, ada, id)).toBeNull();
  expect(await pagesOf(database)).toEqual([['Another one']]);
  expect(await postOf(database, ada, own)).toBeNull();
  expect(await openOpportunity(database, ada, own)).toMatchObject({ title: 'Beca Aurora', status: 'pending' });
  expect(await deletePost(database, ada, id, now)).toBe('not-found');
  expect(await updatePost(database, ada, id, draft, now)).toEqual({ is: 'not-found' });

  const again = idOf(await publishOpportunity(database, ada, own, draft, now, limits));
  expect(again).not.toBe(id);
  expect(await postOf(database, ada, own)).toBe(again);
});

test("nobody deletes someone else's Post, which is said not to exist", async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const id = await posted(database, ada);
  expect(await deletePost(database, eve, id, now)).toBe('not-found');
  expect(await deletePost(database, eve, 'never-existed', now)).toBe('not-found');
  expect(await openPost(database, null, id)).toMatchObject({ title: 'Beca Aurora' });
});

test('deleting Posts leaves no room for more that day, also at once, and what was published before does not count', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const old = idOf(await publishNew(database, ada, draft, later(-24), limits));
  const ids: string[] = [];
  for (let index = 0; index < 9; index += 1) ids.push(idOf(await publishNew(database, ada, draft, now, limits)));
  expect(await deletePost(database, ada, old, now)).toBe('deleted');

  const all = await Promise.all([
    ...ids.map((id) => deletePost(database, ada, id, now)),
    ...ids.map(() => publishNew(database, ada, draft, now, limits)),
  ]);
  expect(all.filter((one) => one === 'deleted')).toHaveLength(9);
  expect(all.filter((one) => typeof one === 'object' && one.is === 'published')).toHaveLength(1);

  expect(await publishNew(database, eve, draft, now, limits)).toMatchObject({ is: 'published' });
  // Forgetting what no longer counts does not make room either.
  await forgetDeletedPosts(database, later(23.9));
  expect(await publishNew(database, ada, draft, later(23.9), limits)).toEqual({ is: 'too-many' });
  expect(await publishNew(database, ada, draft, later(24), limits)).toMatchObject({ is: 'published' });
});

test('what is kept of a deleted Post is when it was published, for a day', async () => {
  const { auth, database, visitors: [adaVisits], people: [ada] } = await techieWith('Ada');
  const kept = async () => (await personalData(auth, adaVisits.headers, now))!.deletedPosts;
  await deletePost(database, ada, await posted(database, ada, {}, later(-24)), now);
  expect(await kept()).toEqual([]);
  await deletePost(database, ada, await posted(database, ada), later(1));
  expect(await kept()).toEqual([{ id: expect.any(Number), userId: ada.id, publishedAt: now }]);

  expect(await forgetDeletedPosts(database, later(23.9))).toBe(0);
  expect(await forgetDeletedPosts(database, later(24))).toBe(1);
  expect(await kept()).toEqual([]);
});

test('an author has all their Posts, passed ones included, the newest first, and nobody else has them', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  expect(await myPosts(database, ada)).toEqual([]);
  const passed = await posted(database, ada, { title: 'Passed', ...closing('2027-03-05') }, later(-48));
  // Without its Opportunity it is still theirs.
  const own = await created(database, ada, { title: 'Alone' });
  const alone = idOf(await publishOpportunity(database, ada, own, { ...draft, title: 'Alone' }, later(-1), limits));
  await deleteOpportunity(database, ada, own);
  for (let index = 0; index < 21; index += 1) await posted(database, ada, { title: 'New' }, now);
  await posted(database, eve, { title: 'Of Eve' });

  const list = await myPosts(database, ada);
  expect(list.map(({ title }) => title)).toEqual([...Array<string>(21).fill('New'), 'Alone', 'Passed']);
  expect(list.at(-1)).toEqual(await openPost(database, ada, passed));
  expect(list.at(-2)).toMatchObject({ id: alone, mine: true });
  expect((await myPosts(database, eve)).map(({ title }) => title)).toEqual(['Of Eve']);
});

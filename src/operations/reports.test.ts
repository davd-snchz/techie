import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { Database } from '@/database/client';
import type { OpportunityDraft } from '@/rules/opportunity';
import { administrators, dismissReports, postsToReview, reportedPosts, setAdministrator, takeDownPost } from './administrator';
import { deletePost, feedPage, openPost, publishNew, updatePost } from './feed';
import { deleteAccount, personalData } from './personal-data';
import { closeNotice, forgetReports, notices, postToReport, reportedBy, reportPost } from './reports';
import type { Person } from './sign-in';

const now = new Date('2027-03-06T20:00:00Z');
const hour = 60 * 60 * 1000;
const later = (hours: number) => new Date(now.getTime() + hours * hour);
const limits = { reportsPerDay: 20 };

const draft = {
  title: 'Win money from home',
  applicationWindow: { opens: null, closes: { date: '2027-03-20' } },
  event: null,
  link: 'https://example.com/money',
  description: 'Send us your card.',
};
const spam = { reason: 'spam', words: '', seenEdits: 0 };

/** The id of a new Post. */
async function posted(database: Database, person: Person, given: Partial<OpportunityDraft> = {}, at = now) {
  const published = await publishNew(database, person, { ...draft, ...given }, at, { postsPerDay: 1000 });
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  return published.id;
}

test('a person reports a Post once, also many times at once, and it stays in the Feed', async () => {
  const { database, people: [ada, eve, bob] } = await techieWith('Ada', 'Eve', 'Bob');
  const id = await posted(database, ada);
  expect(await postToReport(database, eve, id)).toEqual({ is: 'reportable', seenEdits: 0 });
  expect(await reportedBy(database, eve)).toEqual([]);

  const all = await Promise.all(Array.from({ length: 8 }, () => reportPost(database, eve, id, spam, now, limits)));
  expect(all.filter(({ is }) => is === 'reported')).toHaveLength(1);
  expect(all.filter(({ is }) => is === 'already')).toHaveLength(7);
  expect(await postToReport(database, eve, id)).toEqual({ is: 'already' });
  expect(await reportedBy(database, eve)).toEqual([id]);

  // Nobody else is affected, its author included.
  expect(await reportedBy(database, ada)).toEqual([]);
  expect(await reportPost(database, bob, id, spam, now, limits)).toEqual({ is: 'reported' });
  const { posts } = await feedPage(database, { person: null, timeZone: 'Europe/Madrid', now });
  expect(posts.map((post) => post.id)).toEqual([id]);
});

test('one that has passed can be reported, and neither one’s own nor one that does not exist', async () => {
  const { database, people: [ada, eve] } = await techieWith('Ada', 'Eve');
  const passed = await posted(database, ada, { applicationWindow: { opens: null, closes: { date: '2027-03-01' } } }, later(-24 * 10));
  expect(await reportPost(database, ada, passed, spam, now, limits)).toEqual({ is: 'own' });
  expect(await postToReport(database, ada, passed)).toEqual({ is: 'own' });
  expect(await reportPost(database, eve, 'never-existed', spam, now, limits)).toEqual({ is: 'not-found' });
  expect(await reportPost(database, eve, passed, { ...spam, reason: '' }, now, limits)).toEqual({ is: 'wrong', problem: 'reason-missing' });
  expect(await reportPost(database, eve, passed, spam, now, limits)).toEqual({ is: 'reported' });
});

test('a person reports up to 20 Posts in 24 hours, also at once, and one that is deleted meanwhile still counts', async () => {
  const { database, people: [ada, eve, bob] } = await techieWith('Ada', 'Eve', 'Bob');
  const ids: string[] = [];
  for (let index = 0; index < 25; index += 1) ids.push(await posted(database, ada));

  const all = await Promise.all(ids.map((id) => reportPost(database, eve, id, spam, now, limits)));
  expect(all.filter(({ is }) => is === 'reported')).toHaveLength(20);
  expect(all.filter(({ is }) => is === 'too-many')).toHaveLength(5);
  const refused = ids[all.findIndex(({ is }) => is === 'too-many')]!;
  await deletePost(database, ada, ids[all.findIndex(({ is }) => is === 'reported')]!, now);

  expect(await reportPost(database, bob, refused, spam, now, limits)).toEqual({ is: 'reported' });
  expect(await reportPost(database, eve, refused, spam, later(23.9), limits)).toEqual({ is: 'too-many' });
  expect(await reportPost(database, eve, refused, spam, later(24), limits)).toEqual({ is: 'reported' });
});

/** Techie with an Administrator, an author and two people who report. */
async function reviewed() {
  const techie = await techieWith('Root', 'Ada', 'Eve', 'Bob');
  expect(await setAdministrator(techie.database, ' ROOT@example.com ', true)).toBe('done');
  return techie;
}

test('the Administrator is a mark that is given and taken away by email, and works at once', async () => {
  const { database, people: [root, ada] } = await techieWith('Root', 'Ada');
  expect(await reportedPosts(database, root)).toBeNull();
  expect(await administrators(database)).toEqual([]);
  expect(await setAdministrator(database, 'nobody@example.com', true)).toBe('no-account');
  expect(await setAdministrator(database, 'not an email', true)).toBe('no-account');

  expect(await setAdministrator(database, 'root@example.com', true)).toBe('done');
  expect(await administrators(database)).toEqual(['root@example.com']);
  expect(await reportedPosts(database, root)).toEqual([]);
  expect(await postsToReview(database, root)).toBe(0);
  expect(await reportedPosts(database, ada)).toBeNull();

  expect(await setAdministrator(database, 'root@example.com', false)).toBe('done');
  expect(await reportedPosts(database, root)).toBeNull();
  expect(await postsToReview(database, root)).toBeNull();
});

test('the Administrator sees each reported Post as anyone sees it, with the reasons, and never who reported it', async () => {
  const { database, people: [root, ada, eve, bob] } = await reviewed();
  const money = await posted(database, ada);
  const course = await posted(database, ada, { title: 'Course' });
  await posted(database, ada, { title: 'Nobody reports it' });
  await reportPost(database, eve, course, spam, now, limits);
  await updatePost(database, ada, money, { ...draft, title: 'Win money' }, later(1));
  await reportPost(database, eve, money, { reason: 'misleading', words: 'It asks for a card', seenEdits: 0 }, later(1), limits);
  await reportPost(database, bob, money, { reason: 'other', words: '', seenEdits: 99 }, later(2), limits);

  const list = (await reportedPosts(database, root))!;
  expect(list).toEqual([
    { post: await openPost(database, root, course), seenEdits: 0, canBlock: true, reports: [{ id: expect.any(Number), reason: 'spam', words: null, beforeEdit: false }] },
    {
      post: await openPost(database, root, money),
      seenEdits: 1,
      canBlock: true,
      reports: [
        { id: expect.any(Number), reason: 'misleading', words: 'It asks for a card', beforeEdit: true },
        { id: expect.any(Number), reason: 'other', words: null, beforeEdit: false },
      ],
    },
  ]);
  expect(await postsToReview(database, root)).toBe(2);
  for (const secret of [ada.id, eve.id, bob.id, 'Eve', 'Bob', 'example.com"', 'pending']) expect(JSON.stringify(list)).not.toContain(secret);
});

/** What the Administrator has in front of them about a Post. */
async function inFrontOf(database: Database, administrator: Person, id: string) {
  const found = (await reportedPosts(database, administrator))!.find(({ post }) => post.id === id)!;
  return { postId: id, seenEdits: found.seenEdits, reports: found.reports.map((one) => one.id) };
}

test('what is dismissed leaves the list and the Post stays, to be reported again only once it is edited', async () => {
  const { database, people: [root, ada, eve, bob] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, spam, now, limits);
  const seen = await inFrontOf(database, root, id);
  // Another one arrives while the Administrator is deciding.
  await reportPost(database, bob, id, { ...spam, words: 'Later' }, now, limits);

  expect(await dismissReports(database, root, seen)).toBe('done');
  expect(await dismissReports(database, root, seen)).toBe('done');
  expect(await reportedPosts(database, root)).toMatchObject([{ reports: [{ words: 'Later' }] }]);
  expect(await dismissReports(database, root, await inFrontOf(database, root, id))).toBe('done');
  expect(await reportedPosts(database, root)).toEqual([]);
  expect(await openPost(database, null, id)).toMatchObject({ title: draft.title });

  expect(await reportPost(database, eve, id, spam, later(30), limits)).toEqual({ is: 'already' });
  expect(await reportedBy(database, eve)).toEqual([id]);
  // Saving it as it was is not editing it.
  await updatePost(database, ada, id, draft, later(30));
  expect(await reportPost(database, eve, id, spam, later(30), limits)).toEqual({ is: 'already' });

  // Even in the same moment.
  await updatePost(database, ada, id, { ...draft, title: 'Win more money' }, now);
  expect(await reportedBy(database, eve)).toEqual([]);
  const again = await Promise.all([1, 2, 3].map(() => reportPost(database, eve, id, { ...spam, seenEdits: 1 }, later(31), limits)));
  expect(again.map(({ is }) => is).toSorted()).toEqual(['already', 'already', 'reported']);
  expect(await reportedPosts(database, root)).toMatchObject([{ seenEdits: 1, reports: [{ reason: 'spam', beforeEdit: false }] }]);
});

test('a Post that the Administrator deletes no longer exists, leaves no room for more that day, and its author is told why', async () => {
  const { database, people: [root, ada, eve] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, { reason: 'other', words: 'I am Eve and it cheated me', seenEdits: 0 }, now, limits);
  const seen = await inFrontOf(database, root, id);

  expect(await takeDownPost(database, root, { ...seen, reason: 'other', words: '' }, later(1))).toEqual({ is: 'wrong', problem: 'words-missing' });
  expect(await openPost(database, null, id)).not.toBeNull();
  expect(await takeDownPost(database, root, { ...seen, reason: 'misleading', words: 'It asks for a card.' }, later(1))).toEqual({ is: 'done' });
  expect(await openPost(database, null, id)).toBeNull();
  expect(await reportedPosts(database, root)).toEqual([]);
  expect(await publishNew(database, ada, draft, later(1), { postsPerDay: 1 })).toEqual({ is: 'too-many' });

  // Exactly that: nothing of the Reports.
  const told = { id: expect.any(Number), postTitle: draft.title, reason: 'misleading', words: 'It asks for a card.' };
  expect(await notices(database, ada)).toEqual([told]);
  expect(await notices(database, eve)).toEqual([]);
  const [own] = await notices(database, ada);
  await closeNotice(database, eve, own!.id);
  expect(await notices(database, ada)).toEqual([told]);
  await closeNotice(database, ada, own!.id);
  expect(await notices(database, ada)).toEqual([]);
});

test('the Administrator decides only about what they saw: not once the Post has changed or is gone', async () => {
  const { database, people: [root, ada, eve] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, spam, now, limits);
  const seen = await inFrontOf(database, root, id);
  await updatePost(database, ada, id, { ...draft, title: 'A right one' }, later(1));

  expect(await dismissReports(database, root, seen)).toBe('changed');
  expect(await takeDownPost(database, root, { ...seen, ...spam, seenEdits: 0 }, later(1))).toEqual({ is: 'changed' });
  expect(await openPost(database, null, id)).toMatchObject({ title: 'A right one' });
  // It still waits, and says that the Report is from before.
  const again = await inFrontOf(database, root, id);
  expect(await reportedPosts(database, root)).toMatchObject([{ seenEdits: 1, reports: [{ beforeEdit: true }] }]);

  await deletePost(database, ada, id, later(2));
  expect(await reportedPosts(database, root)).toEqual([]);
  expect(await dismissReports(database, root, again)).toBe('gone');
  expect(await takeDownPost(database, root, { ...again, reason: 'spam', words: '' }, later(2))).toEqual({ is: 'gone' });
  expect(await notices(database, ada)).toEqual([]);
});

test('of two decisions at once about a Post, one is done, and its author is told at most once', async () => {
  const { database, people: [root, ada, eve] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, spam, now, limits);
  const seen = await inFrontOf(database, root, id);
  const deleting = () => takeDownPost(database, root, { ...seen, ...spam }, now);
  const all = await Promise.all([deleting(), deleting(), deletePost(database, ada, id, now), deleting()]);
  expect(all.filter((one) => one === 'deleted' || (typeof one === 'object' && one.is === 'done'))).toHaveLength(1);
  expect(await notices(database, ada)).toHaveLength(all[2] === 'deleted' ? 0 : 1);
  expect(await dismissReports(database, root, seen)).toBe('gone');
});

test('nobody else decides anything, nor learns what there is', async () => {
  const { database, people: [root, ada, eve] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, spam, now, limits);
  const seen = await inFrontOf(database, root, id);
  for (const person of [ada, eve]) {
    for (const one of [seen, { ...seen, postId: 'never-existed' }, { ...seen, seenEdits: 7 }]) {
      expect(await dismissReports(database, person, one)).toBe('not-found');
      expect(await takeDownPost(database, person, { ...one, reason: '', words: '' }, now)).toEqual({ is: 'not-found' });
    }
    expect(await reportedPosts(database, person)).toBeNull();
    expect(await postsToReview(database, person)).toBeNull();
  }
  expect(await inFrontOf(database, root, id)).toEqual(seen);
});

test('a Report goes away with whoever made it, and without its Post it is kept for a day', async () => {
  const { auth, database, visitors: [, adaVisits, eveVisits, bobVisits], people: [root, ada, eve, bob] } = await reviewed();
  const id = await posted(database, ada);
  await reportPost(database, eve, id, { ...spam, words: 'By Eve' }, now, limits);
  await reportPost(database, bob, id, { ...spam, words: 'By Bob' }, now, limits);
  await deleteAccount(auth, eveVisits.headers, eve.id);
  expect(await reportedPosts(database, root)).toMatchObject([{ reports: [{ words: 'By Bob' }] }]);

  const kept = async () => (await personalData(auth, bobVisits.headers, now))!.reports;
  expect(await forgetReports(database, later(48))).toBe(0);
  await deleteAccount(auth, adaVisits.headers, ada.id);
  expect(await reportedPosts(database, root)).toEqual([]);
  expect(await postsToReview(database, root)).toBe(0);
  expect(await kept()).toMatchObject([{ postId: null, words: 'By Bob' }]);
  expect(await forgetReports(database, later(23.9))).toBe(0);
  expect(await forgetReports(database, later(24))).toBe(1);
  expect(await kept()).toEqual([]);
});

test('the download has the Reports that a person made and the notices they have not closed, and never that someone reported them', async () => {
  const { auth, database, visitors: [, adaVisits, eveVisits], people: [root, ada, eve] } = await reviewed();
  const [first, second] = [await posted(database, ada), await posted(database, ada)];
  for (const id of [first, second]) await reportPost(database, eve, id, { ...spam, words: 'It cheated me' }, now, limits);
  await takeDownPost(database, root, { ...(await inFrontOf(database, root, first)), ...spam }, now);

  const adas = (await personalData(auth, adaVisits.headers, now))!;
  expect(adas.reports).toEqual([]);
  expect(adas.notices).toMatchObject([{ postTitle: draft.title, reason: 'spam' }]);
  for (const secret of [eve.id, 'It cheated me']) expect(JSON.stringify(adas)).not.toContain(secret);
  const eves = (await personalData(auth, eveVisits.headers, now))!.reports as { postId: string | null }[];
  expect(eves.map(({ postId }) => postId).toSorted()).toEqual([second, null].toSorted());
  expect(eves.find(({ postId }) => postId)).toMatchObject({ reason: 'spam', words: 'It cheated me' });
});

import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { Database } from '@/database/client';
import type { OpportunityDraft } from '@/rules/opportunity';
import { openPost, postOf, publishNew, publishOpportunity, type Published } from './feed';
import { createOpportunity, deleteOpportunity, openOpportunity, timelineOpportunities, updateOpportunity } from './opportunities';
import { deleteAccount } from './personal-data';
import { changeSettings } from './settings';
import type { Person } from './sign-in';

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
  const post = { ...draft, id: postId, title: 'Beca Aurora 2027', author: 'Ada', publishedAt: now, mine: false };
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
  expect(own).toEqual({ ...draft, id: own!.id, status: 'pending' });
  expect(await postOf(database, ada, own!.id)).toBe(id);

  const wrong = await publishNew(database, ada, { ...draft, ...closing('2027-03-05'), title: 'Late' }, now, limits);
  expect(wrong).toEqual({ is: 'wrong', problems: [{ field: 'closes', code: 'has-passed' }] });
  expect(await timelineOpportunities(database, ada)).toHaveLength(1);
});

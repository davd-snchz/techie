import { expect, test } from 'vitest';
import { techieWith } from '../../tests/operations/people';
import type { OpportunityDraft } from '@/rules/opportunity';
import { askForUpvote, giveAskedUpvote } from './asked-upvote';
import { deletePost, openPost, publishNew } from './feed';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const minutesLater = (minutes: number) => new Date(now.getTime() + minutes * 60 * 1000);
const draft = {
  title: 'Beca Aurora',
  applicationWindow: { opens: null, closes: { date: '2027-03-20' } },
  event: null,
} satisfies OpportunityDraft;

async function withPost() {
  const techie = await techieWith('Ada', 'Eve');
  const { auth, database, people: [ada, eve] } = techie;
  const post = async () => {
    const published = await publishNew(database, ada, draft, now, { postsPerDay: 1000 });
    if (published.is !== 'published') throw new Error('It was not published');
    return published.id;
  };
  const upvotes = async (id: string) => (await openPost(database, null, id))!.upvotes;
  return { auth, database, ada, eve, post, upvotes, id: await post() };
}

test('an Upvote asked for without an account is given once whoever asked signs in, and never taken back', async () => {
  const { auth, eve, id, upvotes } = await withPost();
  const ticket = askForUpvote(auth, { postId: id, browser: 'of-eve', now });
  expect(await upvotes(id)).toBe(0);
  for (let times = 0; times < 2; times++) {
    const given = await giveAskedUpvote(auth, eve, { ticket, browser: 'of-eve', now: minutesLater(29) });
    expect(given).toEqual({ postId: id, is: 'saved', upvotes: 1, upvoted: true });
  }
});

test('it is of no use in another browser, for another Post, too late or made up', async () => {
  const { auth, eve, id, post, upvotes } = await withPost();
  const other = await post();
  const ticket = askForUpvote(auth, { postId: id, browser: 'of-mallory', now });
  const [, until, seal] = ticket.split('.');
  const later = String(minutesLater(300).getTime());

  const tries = [
    { ticket, browser: 'of-eve' },
    { ticket, browser: '' },
    { ticket, browser: 'of-mallory', now: minutesLater(30) },
    { ticket: `${other}.${until}.${seal}`, browser: 'of-mallory' },
    { ticket: `${id}.${later}.${seal}`, browser: 'of-mallory' },
    { ticket: `${id}.${until}`, browser: 'of-mallory' },
    { ticket: `${id}.${until}.`, browser: 'of-mallory' },
    { ticket: id, browser: 'of-mallory' },
    { ticket: '', browser: 'of-mallory' },
  ];
  for (const given of tries) expect(await giveAskedUpvote(auth, eve, { now, ...given }), JSON.stringify(given)).toBeNull();
  // Not even for whoever has no secret and knows that it is empty.
  const empty = askForUpvote(auth, { postId: id, browser: '', now });
  expect(await giveAskedUpvote(auth, eve, { ticket: empty, browser: '', now })).toBeNull();
  for (const one of [id, other]) expect(await upvotes(one)).toBe(0);
});

test('if it no longer makes sense nothing is done, and it says how things stand', async () => {
  const { auth, database, ada, eve, id, post, upvotes } = await withPost();
  const browser = 'of-someone';
  const ticket = askForUpvote(auth, { postId: id, browser, now });
  expect(await giveAskedUpvote(auth, ada, { ticket, browser, now })).toMatchObject({ is: 'own', upvotes: 0 });
  await setUpvote(database, eve, id, true, now);
  expect(await giveAskedUpvote(auth, eve, { ticket, browser, now })).toMatchObject({ is: 'saved', upvotes: 1, upvoted: true });

  const over = new Date('2027-03-20T23:00:00Z');
  const passed = await post();
  const late = askForUpvote(auth, { postId: passed, browser, now: over });
  expect(await giveAskedUpvote(auth, eve, { ticket: late, browser, now: over })).toMatchObject({ postId: passed, is: 'passed', upvotes: 0 });
  expect(await upvotes(passed)).toBe(0);

  await deletePost(database, ada, id, now);
  expect(await giveAskedUpvote(auth, eve, { ticket, browser, now })).toEqual({ postId: id, is: 'not-found' });
});

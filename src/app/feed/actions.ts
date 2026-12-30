'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { addPost } from '@/operations/add-post';
import { closeBlockNotice as closeBlock } from '@/operations/block';
import { deletePost, feedPage, postWithLink, publishNew, publishOpportunity, updatePost, type FeedPage, type Published } from '@/operations/feed';
import { closeNotice as close } from '@/operations/reports';
import { setUpvote, type SetUpvote } from '@/operations/upvotes';
import { readHad, type Had } from '@/rules/feed-page';
import { readFeedSearch, type FeedSearch } from '@/rules/feed-search';
import type { Problem } from '@/rules/opportunity';
import { returnPath } from '@/rules/return-path';
import { timeZoneOrUtc } from '@/rules/time-zone';
import { draftIn } from '../(timeline)/opportunities/draft';
import type { Refused } from '../(timeline)/opportunities/opportunity-form';
import { samePost, type SamePost } from '../(timeline)/opportunities/same-post';
import { currentPerson, personOrSignIn } from '../person';
import { afterUpvote, signInToUpvote } from '../sign-in/arrive';
import { step } from '../sign-in/steps';
import { feedLimits } from './limits';
import { inTheList } from './in-the-list';

/** The Posts of a search besides the ones that whoever looks already has. Anyone can call it, with anything. */
export async function moreOfTheFeed(had: Had, browserTimeZone: string, search: FeedSearch): Promise<FeedPage> {
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? timeZoneOrUtc(browserTimeZone);
  return inTheList(await feedPage(appDatabase(), { person, timeZone, now: now(), search: readFeedSearch(search ?? {}), ...readHad(had) }));
}

/** The Post that already has a link, to say so while someone writes theirs. */
export async function findSamePost(link: string): Promise<SamePost | null> {
  const found = await postWithLink(appDatabase(), await personOrSignIn(), String(link), now());
  return found && samePost(found);
}

/** Publishes an Opportunity as its preview says and goes to the Feed, or says what prevents it. */
export async function publishChosen(id: string, form: FormData): Promise<Refused> {
  const published = await publishOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now(), feedLimits());
  // Drawing the page again says that it can no longer be published.
  if (published.is === 'passed' || published.is === 'copy-of-hidden') redirect(`/feed/publish/${id}`);
  return leadOn(published);
}

/** The same with one that is written there, which is also saved in the Timeline. */
export async function publishWritten(form: FormData): Promise<Refused> {
  return leadOn(await publishNew(appDatabase(), await personOrSignIn(), draftIn(form), now(), feedLimits()));
}

function leadOn(published: Published): Refused {
  switch (published.is) {
    case 'wrong':
      return published.problems;
    case 'blocked':
      return { refused: 'blocked' };
    case 'too-many':
      return { refused: 'too-many-posts', atMost: feedLimits().postsPerDay };
    case 'already-published':
    case 'copy-of':
      redirect(`/feed/${published.id}`);
    case 'published':
      revalidatePath('/', 'layout');
      redirect(`/feed?published=${published.id}`);
    default:
      notFound();
  }
}

/** Saves the person's own copy of a Post. Says whether there is a new one, or what prevents it. */
export async function addFromFeed(id: string, form: FormData): Promise<Problem[] | 'added' | 'not-added'> {
  const added = await addPost(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (added.is === 'wrong') return added.problems;
  if (added.is !== 'added') return 'not-added';
  revalidatePath('/', 'layout');
  return 'added';
}

/** Saves what the form of a Post says and goes to it, or says what prevents it. */
export async function editPost(id: string, form: FormData): Promise<Refused> {
  const updated = await updatePost(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (updated.is === 'not-found') notFound();
  if (updated.is === 'blocked') return { refused: 'blocked' };
  if (updated.is === 'wrong') return updated.problems;
  revalidatePath('/', 'layout');
  redirect(`/feed/${id}`);
}

/**
 * Gives an Upvote to a Post or takes it back, and says how it stands. No page is drawn again, so that the list does
 * not move: see `upvotes-said.ts`.
 */
export async function saveUpvote(id: string, give: boolean, from: string): Promise<SetUpvote | { is: 'signed-out'; signIn: string }> {
  const person = await currentPerson();
  if (person) return setUpvote(appDatabase(), person, String(id), give === true, now());
  // One is given after signing in, but never taken back.
  return { is: 'signed-out', signIn: give === true ? await signInToUpvote(String(id), from) : step('email', from) };
}

/** What a visitor presses. It leads to sign-in, or gives the Upvote if they have already signed in in another tab. */
export async function askToUpvote(form: FormData): Promise<void> {
  const [id, from] = [String(form.get('post')), returnPath(form.get('from'))];
  const person = await currentPerson();
  if (!person) redirect(await signInToUpvote(id, from));
  redirect(afterUpvote({ postId: id, ...(await setUpvote(appDatabase(), person, id, true, now())) }, from));
}

/** Deletes a Post for good, once its author has said yes. */
export async function removePost(form: FormData): Promise<void> {
  await deletePost(appDatabase(), await personOrSignIn(), String(form.get('id')), now());
  revalidatePath('/', 'layout');
  redirect('/feed/mine');
}

/** Forgets what the Administrator did to a Post of the person, once they have read it. */
export async function closeNotice(form: FormData): Promise<void> {
  const id = Number(form.get('id'));
  if (Number.isInteger(id)) await close(appDatabase(), await personOrSignIn(), id);
  revalidatePath('/feed/mine');
}

/** The same with the notice that their account is blocked. */
export async function closeBlockNotice(): Promise<void> {
  await closeBlock(appDatabase(), await personOrSignIn(), now());
  revalidatePath('/feed/mine');
}

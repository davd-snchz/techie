'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { addPost } from '@/operations/add-post';
import { deletePost, feedPage, postWithLink, publishNew, publishOpportunity, updatePost, type FeedPage, type Published } from '@/operations/feed';
import type { Problem } from '@/rules/opportunity';
import { timeZoneOrUtc } from '@/rules/time-zone';
import { draftIn } from '../(timeline)/opportunities/draft';
import type { Refused } from '../(timeline)/opportunities/opportunity-form';
import type { SamePost } from '../(timeline)/opportunities/use-same-post';
import { currentPerson, personOrSignIn } from '../person';
import { feedLimits } from './limits';
import { inTheList } from './in-the-list';

/** The Posts that follow one, for whoever looks. Anyone can call it, with anything. */
export async function moreOfTheFeed(after: { id: string; publishedAt: Date }, browserTimeZone: string): Promise<FeedPage> {
  const { id, publishedAt } = after ?? {};
  if (typeof id !== 'string' || !(publishedAt instanceof Date) || Number.isNaN(publishedAt.getTime())) return { posts: [], more: false };
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? timeZoneOrUtc(browserTimeZone);
  return inTheList(await feedPage(appDatabase(), { person, timeZone, now: now(), after: { id, publishedAt } }));
}

/** The Post that already has a link, to say so while someone writes theirs. */
export async function findSamePost(link: string): Promise<SamePost | null> {
  const found = await postWithLink(appDatabase(), await personOrSignIn(), String(link), now());
  return found && { id: found.id, title: found.title };
}

/** Publishes an Opportunity as its preview says and goes to the Feed, or says what prevents it. */
export async function publishChosen(id: string, form: FormData): Promise<Refused> {
  const published = await publishOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now(), feedLimits());
  // Drawing the page again says that it can no longer be published.
  if (published.is === 'passed') redirect(`/feed/publish/${id}`);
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

/** Where a person was when they decided to add a Post: in the list, or in its page. */
export type AddedFrom = 'feed' | 'post';

/** Saves the person's own copy of a Post, and says where to go on, or what prevents it. */
export async function addFromFeed(id: string, from: AddedFrom, form: FormData): Promise<Problem[] | { leadsTo: string }> {
  const added = await addPost(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  const page = `/feed/${encodeURIComponent(id)}`;
  switch (added.is) {
    case 'wrong':
      return added.problems;
    case 'added':
      return { leadsTo: from === 'feed' ? `/feed?added=${encodeURIComponent(id)}` : `${page}?added` };
    default:
      // Its page says why: it has passed, it no longer exists or the person already had it.
      return { leadsTo: page };
  }
}

/** Saves what the form of a Post says and goes to it, or says what prevents it. */
export async function editPost(id: string, form: FormData): Promise<Problem[]> {
  const updated = await updatePost(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (updated.is === 'not-found') notFound();
  if (updated.is === 'wrong') return updated.problems;
  revalidatePath('/', 'layout');
  redirect(`/feed/${id}`);
}

/** Deletes a Post for good, once its author has said yes. */
export async function removePost(form: FormData): Promise<void> {
  await deletePost(appDatabase(), await personOrSignIn(), String(form.get('id')), now());
  revalidatePath('/', 'layout');
  redirect('/feed/mine');
}

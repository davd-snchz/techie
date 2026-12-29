'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { feedPage, postWithLink, publishNew, publishOpportunity, type FeedPage, type Published } from '@/operations/feed';
import { readFeedSearch, type FeedSearch } from '@/rules/feed-search';
import { timeZoneOrUtc } from '@/rules/time-zone';
import { draftIn } from '../(timeline)/opportunities/draft';
import type { Refused } from '../(timeline)/opportunities/opportunity-form';
import type { SamePost } from '../(timeline)/opportunities/use-same-post';
import { currentPerson, personOrSignIn } from '../person';
import { feedLimits } from './limits';
import { inTheList } from './in-the-list';

/** The Posts that follow one in a search, for whoever looks. Anyone can call it, with anything. */
export async function moreOfTheFeed(after: { id: string; publishedAt: Date }, browserTimeZone: string, search: FeedSearch): Promise<FeedPage> {
  const { id, publishedAt } = after ?? {};
  if (typeof id !== 'string' || !(publishedAt instanceof Date) || Number.isNaN(publishedAt.getTime())) return { posts: [], more: false };
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? timeZoneOrUtc(browserTimeZone);
  return inTheList(await feedPage(appDatabase(), { person, timeZone, now: now(), search: readFeedSearch(search ?? {}), after: { id, publishedAt } }));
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
      redirect(`/feed/${published.id}`);
    case 'published':
      revalidatePath('/', 'layout');
      redirect(`/feed?published=${published.id}`);
    default:
      notFound();
  }
}

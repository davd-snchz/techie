import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { askForUpvote, giveAskedUpvote } from '@/operations/asked-upvote';
import { personAsking } from '@/operations/sign-in';
import { takeTicket, withTicket } from '@/rules/return-path';
import { forget, keep, read } from './cookies';
import { step } from './steps';

/** Where someone without an account goes when they press Upvote: to sign in, with the ticket that gives it afterwards. */
export async function signInToUpvote(postId: string, from: string): Promise<string> {
  // One for all that is pressed until someone signs in, so that each tab goes on with its own.
  const browser = (await read('asked')) || randomBytes(32).toString('base64url');
  await keep('asked', browser);
  return step('email', withTicket(from, askForUpvote(appAuth(), { postId, browser, now: now() })));
}

/**
 * Where someone goes once their session is open: where they were, with the Upvote that they had pressed. Whatever
 * else was waiting in this browser is forgotten, also if they have signed in by another way.
 */
export async function arrive(next: unknown): Promise<string> {
  const { place, ticket } = takeTicket(next);
  const browser = await read('asked');
  await forget('asked');
  if (!ticket || !browser) return place;

  // With the cookies of the session that has just been opened, and not with the ones that the request brought.
  const person = await personAsking(appAuth(), new Headers({ cookie: (await cookies()).toString() }));
  const given = person && (await giveAskedUpvote(appAuth(), person, { ticket, browser, now: now() }));
  return given ? afterUpvote(given, place) : place;
}

/** Where they were, or the page of the Post if it says why it could not be upvoted. */
export function afterUpvote({ postId, is }: { postId: string; is: string }, place: string): string {
  if (is === 'passed' || is === 'hidden' || is === 'not-found') return `/feed/${encodeURIComponent(postId)}`;
  // They only see the number, so the page says why.
  if (is === 'blocked') return `/feed/${encodeURIComponent(postId)}?refused`;
  const { pathname, searchParams } = new URL(place, 'http://techie.invalid');
  // The page of the Post already shows it. In the Feed it has to be found again.
  if (pathname !== '/feed') return place;
  searchParams.set('upvoted', postId);
  return `${pathname}?${searchParams}`;
}

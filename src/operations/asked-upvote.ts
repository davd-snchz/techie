import { constantTimeEqual } from 'better-auth/crypto';
import type { Auth } from '@/auth/auth';
import type { Person } from './sign-in';
import { setUpvote, type SetUpvote } from './upvotes';

/** The same as what a proved email waits for its Public Name. */
const waitsFor = 30 * 60 * 1000;

type Pressed = {
  /** A secret that the browser keeps only from pressing until someone signs in. */
  browser: string;
  now: Date;
};

/**
 * Someone without an account has pressed Upvote. Gives the ticket that goes with them while they sign in. Techie
 * keeps nothing: the ticket travels in the address, and is worth nothing without the secret of the same browser. So
 * an address that someone else prepares or copies gives no Upvote.
 */
export function askForUpvote(auth: Pick<Auth, 'hash'>, { postId, browser, now }: Pressed & { postId: string }): string {
  const until = String(now.getTime() + waitsFor);
  return [postId, until, seal(auth, postId, until, browser)].join('.');
}

/**
 * Gives the Upvote of a ticket to whoever has just signed in with it, or nothing if the ticket is not good. It only
 * gives: one that was already given stays, whoever signed in.
 */
export async function giveAskedUpvote(
  auth: Pick<Auth, 'hash' | 'database'>,
  person: Person,
  { ticket, browser, now }: Pressed & { ticket: string },
): Promise<({ postId: string } & SetUpvote) | null> {
  const [, postId, until, sealed] = /^([\w-]+)\.(\d+)\.([\w-]+)$/.exec(ticket) ?? [];
  if (!browser || !postId || !until || !sealed) return null;
  if (!constantTimeEqual(sealed, seal(auth, postId, until, browser)) || now.getTime() >= Number(until)) return null;
  return { postId, ...(await setUpvote(auth.database, person, postId, true, now)) };
}

const seal = ({ hash }: Pick<Auth, 'hash'>, postId: string, until: string, browser: string) => hash('upvote asked for', postId, until, browser);

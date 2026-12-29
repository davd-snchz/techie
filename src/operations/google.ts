import { randomUUID } from 'node:crypto';
import { isAPIError } from 'better-auth/api';
import { and, eq } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { google } from '@/auth/google';
import { openUnprovedGoogle, sealHeldAccount, sealUnprovedGoogle } from '@/auth/held-account';
import { account, user } from '@/database/schema';
import { emailAddress } from '@/rules/email';
import { googleVouchesFor } from '@/rules/google';
import { knownBrowser } from './code-limits';
import type { Transaction } from './email-quota';
import type { SignedIn } from './sign-in';

/** Where to send the browser so that Google says who the person is. `next` is where they were going. */
export async function startGoogle(
  { better }: Auth,
  asked: { next: string; headers: Headers },
): Promise<{ address: string; cookies: string[] }> {
  const { response, headers } = await better.api.signInSocial({
    body: { provider: google, callbackURL: asked.next, disableRedirect: true },
    headers: asked.headers,
    returnHeaders: true,
  });
  if (!response.url) throw new Error('Google has no address');
  return { address: response.url, cookies: headers.getSetCookie() };
}

export type GoogleAnswer = { next: string; cookies: string[] } & (
  | SignedIn
  /** The email is proved and has no account. `held` is what `createAccount` needs to finish it. */
  | { is: 'new'; held: string }
  /** Google does not vouch for the email. `google` is what `enterCode` needs to link it once a code proves it. */
  | { is: 'not-vouched'; email: string; google: string }
  /** They changed their mind at Google. */
  | { is: 'cancelled' }
  | { is: 'failed' }
);

/** Reads what Google answers when the person comes back. With an account it opens a session. */
export async function finishGoogle(
  auth: Auth,
  given: { answer: { state?: string; code?: string; error?: string }; browser: string; headers: Headers; now: Date },
): Promise<GoogleAnswer> {
  const read = await readAnswer(auth, given);
  if (!read) return { is: 'failed', next: '/', cookies: [] };

  const { person, cancelled, next, cookies } = read;
  if (cancelled) return { is: 'cancelled', next, cookies };
  const email = person && emailAddress(person.email);
  if (!email) return { is: 'failed', next, cookies };

  const googleSub = person.sub;
  let userId = await ownerOf(auth, googleSub);
  if (!userId) {
    const came = { email, googleSub };
    if (!vouched(person)) {
      return { is: 'not-vouched', email, google: await sealUnprovedGoogle(auth, came, given.now), next, cookies };
    }
    userId = await joinGoogle(auth, { ...came, now: given.now });
    if (!userId) return { is: 'new', held: await sealHeldAccount(auth, came, given.now), next, cookies };
  }

  const session = await auth.better.api.openSession({ body: { userId }, headers: given.headers, returnHeaders: true });
  if (!session.response.email) return { is: 'failed', next, cookies };
  return {
    is: 'signed-in',
    next,
    cookies: [...cookies, ...session.headers.getSetCookie()],
    known: knownBrowser(auth, session.response.email, given.browser),
  };
}

/** Google changes the email of an account, but never its `sub`. */
async function ownerOf({ database }: Auth, googleSub: string): Promise<string | null> {
  const [found] = await database
    .select({ userId: account.userId })
    .from(account)
    .where(and(eq(account.providerId, google), eq(account.accountId, googleSub)));
  return found?.userId ?? null;
}

/** Links a Google account to the person who has this email, if there is one. The email has to be proved before. */
export async function joinGoogle({ database }: Auth, came: { email: string; googleSub: string; now: Date }): Promise<string | null> {
  return database.transaction(async (transaction) => {
    // If the email of the account is changing, it waits until it knows whose it is.
    const [person] = await transaction.select({ id: user.id }).from(user).where(eq(user.email, came.email)).for('key share');
    if (!person) return null;
    await linkGoogle(transaction, { ...came, userId: person.id });
    return person.id;
  });
}

/**
 * From now on this Google account opens the account of that person, who has to prove before that it can. Says
 * whether it is a new way in: one that already opens an account stays there. Google's tokens are not kept,
 * because Techie does not use them.
 */
export async function linkGoogle(transaction: Transaction, link: { userId: string; googleSub: string; now: Date }): Promise<boolean> {
  const { userId, googleSub, now } = link;
  const { rowCount } = await transaction
    .insert(account)
    .values({ id: randomUUID(), providerId: google, accountId: googleSub, userId, createdAt: now, updatedAt: now })
    .onConflictDoNothing({ target: [account.providerId, account.accountId] });
  return rowCount === 1;
}

const vouched = (person: { email: string; email_verified: boolean; hd?: string | undefined }) =>
  googleVouchesFor({ email: person.email, verified: person.email_verified, workspace: person.hd });

/** The email that a browser has to prove with a code before its Google account is linked, if there is one. */
export async function emailToProve(auth: Auth, sealed: string | undefined, now: Date): Promise<string | null> {
  return (sealed && (await openUnprovedGoogle(auth, sealed, now))?.email) || null;
}

/** The Google account that a code for this email also proves, if the browser came from Google with it. */
export async function provedGoogle(
  auth: Auth,
  proved: { email: string; google: string | undefined; now: Date },
): Promise<string | undefined> {
  const waiting = proved.google ? await openUnprovedGoogle(auth, proved.google, proved.now) : null;
  return waiting?.email === proved.email ? waiting.googleSub : undefined;
}

async function readAnswer({ better }: Auth, given: { answer: { state?: string }; headers: Headers }) {
  try {
    const { response, headers } = await better.api.readGoogleAnswer({
      query: given.answer,
      headers: given.headers,
      returnHeaders: true,
    });
    return { ...response, cookies: headers.getSetCookie() };
  } catch (error) {
    // Better Auth leads to a page of its own when this browser did not ask, or asked too long ago.
    if (isAPIError(error) && error.status === 'FOUND') return null;
    throw error;
  }
}

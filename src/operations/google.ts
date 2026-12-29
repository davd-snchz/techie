import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { google } from '@/auth/google';
import { openUnprovedGoogle } from '@/auth/held-account';
import { account, user } from '@/database/schema';
import type { Transaction } from './email-quota';

/** Google changes the email of an account, but never its `sub`. */
export async function ownerOf(database: Pick<Transaction, 'select'>, googleSub: string): Promise<string | null> {
  const [found] = await database
    .select({ userId: account.userId })
    .from(account)
    .where(and(eq(account.providerId, google), eq(account.accountId, googleSub)));
  return found?.userId ?? null;
}

/** Whether a Google account opens the account of this person. */
export async function hasGoogle(database: Pick<Transaction, '$count'>, personId: string): Promise<boolean> {
  return (await database.$count(account, and(eq(account.userId, personId), eq(account.providerId, google)))) > 0;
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

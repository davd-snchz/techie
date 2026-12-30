import { and, eq, inArray, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Database } from '@/database/client';
import { post, upvote, user } from '@/database/schema';
import type { Transaction } from './email-quota';
import type { Person } from './sign-in';

/** Whether a Post is not of a blocked account. Whoever reads Posts for others asks for it. */
const visible = ({ userId }: { userId: PgColumn }): SQL => sql`${userId} <> all (array(select ${user.id} from ${user} where ${user.blockedAt} is not null))`;
export const notHidden = visible(post);
export const hidden = (table: { userId: PgColumn }) => sql<boolean>`not (${visible(table)})`;

/** Whether the Administrator has an account blocked. To act on it, with its row locked: otherwise it may be blocked meanwhile. */
export async function isBlocked(database: Database | Transaction, person: Person): Promise<boolean> {
  return (await database.$count(user, and(eq(user.id, person.id), isNotNull(user.blockedAt)))) > 0;
}

/** Whether a Post exists and nobody but its author can see it. */
export async function isHidden(database: Database | Transaction, id: string): Promise<boolean> {
  return (await database.$count(post, and(eq(post.id, id), hidden(post)))) > 0;
}

/** Blocks an account, or undoes it. Whoever calls it has its row locked. */
export async function setBlocked(transaction: Transaction, accountId: string, blockedAt: Date | null): Promise<void> {
  await transaction.update(user).set({ blockedAt, blockReadAt: null }).where(eq(user.id, accountId));
  // Postgres changes the number of each of these Posts. They are locked first and in order, as in `deleteAccounts`.
  const upvoted = transaction.select({ id: upvote.postId }).from(upvote).where(eq(upvote.userId, accountId));
  await transaction.select({ id: post.id }).from(post).where(inArray(post.id, upvoted)).orderBy(post.id).for('no key update');
  await transaction.update(upvote).set({ counts: blockedAt === null }).where(eq(upvote.userId, accountId));
}

/** Whether a person is blocked and has not closed the notice that says so. */
export async function seesBlockNotice(database: Database, person: Person): Promise<boolean> {
  return (await database.$count(user, unread(person))) > 0;
}

export async function closeBlockNotice(database: Database, person: Person, now: Date): Promise<void> {
  await database.update(user).set({ blockReadAt: now }).where(unread(person));
}

const unread = (person: Person) => and(eq(user.id, person.id), isNotNull(user.blockedAt), isNull(user.blockReadAt));

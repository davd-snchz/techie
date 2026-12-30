import { inArray, or, type SQL } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { post, upvote, user } from '@/database/schema';
import type { Transaction } from './email-quota';

/**
 * Deletes these accounts and all that is in them, for good. Says how many there were.
 *
 * Every table that holds something of a person points at `user` with `onDelete: 'cascade'`, so all of it goes
 * in one step or none does.
 */
export async function deleteAccounts(database: Database | Transaction, which: SQL): Promise<number> {
  return database.transaction(async (transaction) => {
    const accounts = await transaction.select({ id: user.id }).from(user).where(which).orderBy(user.id).for('update');
    if (accounts.length === 0) return 0;
    const ids = accounts.map(({ id }) => id);

    // Their Upvotes also change Posts of others. All of them are locked first and in order, so that two that delete
    // at once, or one that deletes and one that upvotes, do not wait for each other for ever.
    const upvoted = transaction.select({ id: upvote.postId }).from(upvote).where(inArray(upvote.userId, ids));
    await transaction
      .select({ id: post.id })
      .from(post)
      .where(or(inArray(post.userId, ids), inArray(post.id, upvoted)))
      .orderBy(post.id)
      .for('update');
    return (await transaction.delete(user).where(inArray(user.id, ids))).rowCount ?? 0;
  });
}

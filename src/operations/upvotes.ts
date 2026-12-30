import { and, eq } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { post, upvote, user } from '@/database/schema';
import { isAhead } from '@/rules/post';
import { contentOf } from './content';
import type { Person } from './sign-in';

/** The number of a Post that anyone sees, and whether one of them is of whoever looks. */
export type Upvotes = { upvotes: number; upvoted: boolean };

export type SetUpvote =
  /** `own` and `passed` changed nothing, and say how things stand. */
  | ({ is: 'saved' | 'own' | 'passed' } & Upvotes)
  | { is: 'not-found' };

/**
 * Gives an Upvote of the person to a Post, or takes it back. It says which of the two and not only to change it,
 * so that asking many times is the same as once.
 */
export async function setUpvote(database: Database, person: Person, postId: string, give: boolean, now: Date): Promise<SetUpvote> {
  return database.transaction(async (transaction) => {
    // First the person and then the Post, in the same order as `deleteAccounts`, so that none waits for the other for ever.
    const [voter] = await transaction.select({ id: user.id }).from(user).where(eq(user.id, person.id)).for('key share');
    const [row] = await transaction.select().from(post).where(eq(post.id, postId)).for('no key update');
    if (!voter || !row) return { is: 'not-found' };

    const theirs = and(eq(upvote.userId, person.id), eq(upvote.postId, postId));
    const upvoted = (await transaction.$count(upvote, theirs)) > 0;
    const stands = { upvotes: row.upvotes, upvoted };
    if (row.userId === person.id) return { is: 'own', ...stands };
    if (!isAhead(contentOf(row), now, person.timeZone)) return { is: 'passed', ...stands };

    if (give === upvoted) return { is: 'saved', ...stands };
    // Postgres itself changes the number of the Post.
    if (give) await transaction.insert(upvote).values({ userId: person.id, postId });
    else await transaction.delete(upvote).where(theirs);
    return { is: 'saved', upvotes: row.upvotes + (give ? 1 : -1), upvoted: give };
  });
}

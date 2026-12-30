import { and, eq, isNotNull } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity, post, user } from '@/database/schema';
import { readOpportunity, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import { isAhead } from '@/rules/post';
import { isHidden } from './block';
import { contentOf } from './content';
import { insertOpportunity } from './opportunities';
import type { Person } from './sign-in';

/** What a person has of each Post that they have added, by the id of the Post. */
export type Copies = Record<string, Copy>;
export type Copy = { id: string; status: Status };

export type AddedPost =
  | { is: 'added'; id: string }
  | { is: 'wrong'; problems: Problem[] }
  /** With the copy that they already have. */
  | { is: 'already-added'; id: string }
  /** They published it themselves. */
  | { is: 'own' }
  /** For them, now. */
  | { is: 'passed' }
  /** Also if it is hidden. */
  | { is: 'not-found' };

/**
 * Saves in the Timeline of a person their own copy of a Post, as its preview says. If the Post has changed since, the
 * copy is still the one that they saw.
 */
export async function addPost(database: Database, person: Person, postId: string, draft: OpportunityDraft, now: Date): Promise<AddedPost> {
  return database.transaction(async (transaction) => {
    // One at a time for each person, so that the second of two at once finds the copy of the first.
    const [account] = await transaction.select({ id: user.id }).from(user).where(eq(user.id, person.id)).for('no key update');
    // Until this ends the Post cannot be deleted.
    const [row] = await transaction.select().from(post).where(eq(post.id, postId)).for('key share');
    if (!account || !row || (await isHidden(transaction, postId))) return { is: 'not-found' };
    if (row.userId === person.id) return { is: 'own' };

    const [copy] = await transaction
      .select({ id: opportunity.id })
      .from(opportunity)
      .where(and(eq(opportunity.postId, postId), eq(opportunity.userId, person.id)));
    if (copy) return { is: 'already-added', id: copy.id };
    if (!isAhead(contentOf(row), now, person.timeZone)) return { is: 'passed' };

    const read = readOpportunity(draft, person.timeZone);
    if (read.is === 'wrong') return read;
    const { id } = await insertOpportunity(transaction, person, { ...read.opportunity, status: 'pending', fromFeed: { postId, at: now } }, now);
    return { is: 'added', id };
  });
}

/** What the person has of the Posts of the Feed, also if it is discarded. Only they ever know. */
export async function copiesOf(database: Database, person: Person): Promise<Copies> {
  const rows = await database
    .select({ postId: opportunity.postId, id: opportunity.id, status: opportunity.status })
    .from(opportunity)
    .where(and(eq(opportunity.userId, person.id), isNotNull(opportunity.postId)));
  return Object.fromEntries(rows.map(({ postId, ...copy }) => [postId, copy]));
}

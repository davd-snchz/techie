import { randomUUID } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity, post, user } from '@/database/schema';
import type { OpportunityContent, OpportunityDraft, Problem } from '@/rules/opportunity';
import { comparableLink } from '@/rules/possible-duplicate';
import { isAhead, readPost } from '@/rules/post';
import { contentColumns, contentOf } from './content';
import type { Transaction } from './email-quota';
import { insertOpportunity } from './opportunities';
import type { Person } from './sign-in';

export type FeedLimits = {
  /** How many Posts an account can publish in 24 hours. */
  postsPerDay: number;
};

/** What anyone can read of a Post, with or without an account. Nothing else of its author ever leaves with it. */
export type Post = OpportunityContent & {
  id: string;
  /** The Public Name. */
  author: string;
  publishedAt: Date;
  /** Whether it is of whoever looks. */
  mine: boolean;
};

export type Published =
  | { is: 'published'; id: string }
  | { is: 'wrong'; problems: Problem[] }
  | { is: 'too-many' }
  /** With the Post that it already has. */
  | { is: 'already-published'; id: string }
  /** The Opportunity itself, whatever its preview says. */
  | { is: 'passed' }
  | { is: 'not-found' };

/** Publishes an Opportunity of the person as its preview says, which changes nothing in the Opportunity. */
export async function publishOpportunity(
  database: Database,
  person: Person,
  id: string,
  draft: OpportunityDraft,
  now: Date,
  limits: FeedLimits,
): Promise<Published> {
  const read = readPost(draft, now, person.timeZone);

  return database.transaction(async (transaction) => {
    const cannot = await reasonNotToPublish(transaction, person, now, limits);
    const [row] = await transaction
      .select()
      .from(opportunity)
      .where(and(eq(opportunity.id, id), eq(opportunity.userId, person.id)))
      .for('update');
    if (!row) return { is: 'not-found' };

    const already = await postOf(transaction, person, id);
    if (already) return { is: 'already-published', id: already };
    if (read.is === 'wrong') return read;
    if (!isAhead(contentOf(row), now, person.timeZone)) return { is: 'passed' };
    return cannot ?? insertPost(transaction, person, id, read.opportunity, now);
  });
}

/** Saves a new Opportunity in the Timeline of the person and publishes it: both things or none. */
export async function publishNew(
  database: Database,
  person: Person,
  draft: OpportunityDraft,
  now: Date,
  limits: FeedLimits,
): Promise<Published> {
  const read = readPost(draft, now, person.timeZone);
  if (read.is === 'wrong') return read;

  return database.transaction(async (transaction) => {
    const cannot = await reasonNotToPublish(transaction, person, now, limits);
    if (cannot) return cannot;
    const id = await insertOpportunity(transaction, person, read.opportunity, now);
    return insertPost(transaction, person, id, read.opportunity, now);
  });
}

/** Until the transaction ends nothing else of the person is published, so that several at once do not all see room for one more. */
async function reasonNotToPublish(transaction: Transaction, person: Person, now: Date, { postsPerDay }: FeedLimits): Promise<Published | null> {
  const [account] = await transaction.select({ id: user.id }).from(user).where(eq(user.id, person.id)).for('no key update');
  if (!account) return { is: 'not-found' };
  const aDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const today = await transaction.$count(post, and(eq(post.userId, person.id), gt(post.publishedAt, aDayAgo)));
  return today >= postsPerDay ? { is: 'too-many' } : null;
}

async function insertPost(transaction: Transaction, person: Person, opportunityId: string, content: OpportunityContent, now: Date): Promise<Published> {
  const id = randomUUID();
  const kept = { ...contentColumns(content), comparableLink: comparableLink(content.link) };
  await transaction.insert(post).values({ ...kept, id, userId: person.id, opportunityId, publishedAt: now });
  return { is: 'published', id };
}

/** The Post of an Opportunity of the person, or nothing if it has none. */
export async function postOf(database: Database | Transaction, person: Person, opportunityId: string): Promise<string | null> {
  const [found] = await database
    .select({ id: post.id })
    .from(post)
    .where(and(eq(post.opportunityId, opportunityId), eq(post.userId, person.id)));
  return found?.id ?? null;
}

/** A Post, also once it has passed, for a person or for whoever has no account. */
export async function openPost(database: Database, person: Person | null, id: string): Promise<Post | null> {
  const [row] = await postsWithAuthor(database).where(eq(post.id, id));
  return row ? fromRow(row, person) : null;
}

const postsWithAuthor = (database: Database) =>
  database.select({ post, author: user.publicName }).from(post).innerJoin(user, eq(post.userId, user.id)).$dynamic();

/** Written field by field, so that a new column is never public by itself. */
const fromRow = ({ post: row, author }: { post: typeof post.$inferSelect; author: string }, person: Person | null): Post => ({
  ...contentOf(row),
  id: row.id,
  author,
  publishedAt: row.publishedAt,
  mine: row.userId === person?.id,
});

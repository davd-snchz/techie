import { randomUUIDv7 } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { and, desc, eq, getTableColumns, gt, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '@/database/client';
import { deletedPost, lastDayOf, opportunity, post, upvote, user } from '@/database/schema';
import { calendarDay } from '@/rules/day';
import type { Had } from '@/rules/feed-page';
import { wholeFeed, type FeedSearch } from '@/rules/feed-search';
import { readOpportunity, type OpportunityContent, type OpportunityDraft, type Problem } from '@/rules/opportunity';
import { comparableLink } from '@/rules/possible-duplicate';
import { aheadEverywhere, isAhead, pageSize, readPost } from '@/rules/post';
import { anywhereOnEarth } from '@/rules/time-zone';
import { hidden, isBlocked, notHidden } from './block';
import { contentColumns, contentOf } from './content';
import type { Transaction } from './email-quota';
import { lookingFor } from './feed-search';
import { fromRow as opportunityFromRow, insertOpportunity, type Opportunity } from './opportunities';
import type { Person } from './sign-in';
import type { Upvotes } from './upvotes';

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
  /** When its author last changed it, if they did. */
  editedAt: Date | null;
  /** Whether it is of whoever looks. */
  mine: boolean;
} & Upvotes;

export type Published =
  | { is: 'published'; id: string }
  /** The Administrator has the account blocked. */
  | { is: 'blocked' }
  | { is: 'wrong'; problems: Problem[] }
  | { is: 'too-many' }
  /** With the Post that it already has. */
  | { is: 'already-published'; id: string }
  /** With the Post that it is a copy of, which others can still find. */
  | { is: 'copy-of'; id: string }
  /** The same, while others cannot find it. */
  | { is: 'copy-of-hidden' }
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
    if (cannot?.is === 'blocked') return cannot;
    const [row] = await transaction
      .select()
      .from(opportunity)
      .where(and(eq(opportunity.id, id), eq(opportunity.userId, person.id)))
      .for('update');
    if (!row) return { is: 'not-found' };

    const already = await postOf(transaction, person, id);
    if (already) return { is: 'already-published', id: already };
    const original = await originalOf(transaction, person, opportunityFromRow(row), now);
    if (original) return original.hidden ? { is: 'copy-of-hidden' } : { is: 'copy-of', id: original.id };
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
    const { id } = await insertOpportunity(transaction, person, { ...read.opportunity, status: 'pending', addedByAi: null }, now);
    return insertPost(transaction, person, id, read.opportunity, now);
  });
}

/** Until the transaction ends nothing else of the person is published, so that several at once do not all see room for one more. */
async function reasonNotToPublish(transaction: Transaction, person: Person, now: Date, { postsPerDay }: FeedLimits): Promise<Published | null> {
  if (!(await lockAccount(transaction, person.id))) return { is: 'not-found' };
  if (await isBlocked(transaction, person)) return { is: 'blocked' };
  let today = 0;
  // Those that were deleted count too: otherwise, deleting would leave room to publish without end.
  for (const one of [post, deletedPost]) {
    today += await transaction.$count(one, and(eq(one.userId, person.id), gt(one.publishedAt, aDayBefore(now))));
  }
  return today >= postsPerDay ? { is: 'too-many' } : null;
}

/** Locks an account until the transaction ends. Says whether it still exists. */
export async function lockAccount(transaction: Transaction, userId: string): Promise<boolean> {
  const locked = await transaction.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('no key update');
  return locked.length > 0;
}

/** When something stops counting for a limit of a day. */
export const aDayBefore = (now: Date) => new Date(now.getTime() - 24 * 60 * 60 * 1000);

async function insertPost(transaction: Transaction, person: Person, opportunityId: string, content: OpportunityContent, now: Date): Promise<Published> {
  // Of two Posts of the same moment, the one that was written later is the newest.
  const id = randomUUIDv7();
  await transaction.insert(post).values({ ...postColumns(content), id, userId: person.id, opportunityId, publishedAt: now });
  return { is: 'published', id };
}

const postColumns = (content: OpportunityContent) => ({ ...contentColumns(content), comparableLink: comparableLink(content.link) });

export type UpdatedPost = { is: 'updated' } | { is: 'blocked' } | { is: 'wrong'; problems: Problem[] } | { is: 'not-found' };

/**
 * Changes what a Post of the person says, also once it has passed. It can be left as something that has passed:
 * when the right date is one of those, the Feed must not go on saying another.
 */
export async function updatePost(database: Database, person: Person, id: string, draft: OpportunityDraft, now: Date): Promise<UpdatedPost> {
  return database.transaction(async (transaction) => {
    // Until the transaction ends the account is not blocked.
    if (!(await lockAccount(transaction, person.id))) return { is: 'not-found' };
    if (await isBlocked(transaction, person)) return { is: 'blocked' };
    const [row] = await transaction.select().from(post).where(ownedBy(person, id)).for('update');
    if (!row) return { is: 'not-found' };

    const before = contentOf(row);
    const read = readOpportunity(draft, person.timeZone, before);
    if (read.is === 'wrong') return read;
    if (!isDeepStrictEqual(read.opportunity, before)) {
      await transaction
        .update(post)
        .set({ ...postColumns(read.opportunity), editedAt: now, edits: row.edits + 1 })
        .where(ownedBy(person, id));
    }
    return { is: 'updated' };
  });
}

/**
 * Deletes a Post of the person for good. Its Opportunity stays as it is, and can be published again. Asking first
 * is for whoever calls it.
 */
export async function deletePost(database: Database, person: Person, id: string, now: Date): Promise<'deleted' | 'not-found'> {
  return database.transaction(async (transaction) => ((await deleteForGood(transaction, person.id, id, now)) ? 'deleted' : 'not-found'));
}

/** Whoever deletes a Post does it here, so that it still counts for the limit of a day. Says whether it existed. */
export async function deleteForGood(transaction: Transaction, authorId: string, id: string, now: Date): Promise<boolean> {
  // So that nothing is published between the Post going away and being counted as deleted.
  await lockAccount(transaction, authorId);
  const [deleted] = await transaction
    .delete(post)
    .where(and(eq(post.id, id), eq(post.userId, authorId)))
    .returning({ publishedAt: post.publishedAt });
  if (!deleted) return false;
  if (deleted.publishedAt > aDayBefore(now)) await transaction.insert(deletedPost).values({ ...deleted, userId: authorId });
  return true;
}

/** Forgets the deleted Posts that no longer count for the limit of a day, and says how many. */
export async function forgetDeletedPosts(database: Database, now: Date): Promise<number> {
  const forgotten = await database.delete(deletedPost).where(lte(deletedPost.publishedAt, aDayBefore(now))).returning({ id: deletedPost.id });
  return forgotten.length;
}

const ownedBy = (person: Person, id: string) => and(eq(post.id, id), eq(post.userId, person.id));

/** The Post of an Opportunity of the person, or nothing if it has none. */
export async function postOf(database: Database | Transaction, person: Person, opportunityId: string): Promise<string | null> {
  const [found] = await database
    .select({ id: post.id })
    .from(post)
    .where(and(eq(post.opportunityId, opportunityId), eq(post.userId, person.id)));
  return found?.id ?? null;
}

/** The Post that a copy came from, and whether it is hidden by a block. */
export type Original = { id: string; hidden: boolean };

/** The Post that an Opportunity was copied from, while it is still ahead for the person: it says the same, so there cannot be another. */
export async function originalOf(
  database: Database | Transaction,
  person: Person,
  { fromFeed }: Pick<Opportunity, 'fromFeed'>,
  now: Date,
): Promise<Original | null> {
  if (!fromFeed?.postId) return null;
  const [found] = await database.select({ post, hidden: hidden(post) }).from(post).where(eq(post.id, fromFeed.postId));
  return found && isAhead(contentOf(found.post), now, person.timeZone) ? { id: found.post.id, hidden: found.hidden } : null;
}

/** A Post, also once it has passed, for a person or for whoever has no account. A hidden one, only for its author. */
export async function openPost(database: Database, person: Person | null, id: string): Promise<Post | null> {
  const [row] = await postsFor(database, person).where(eq(post.id, id));
  return row ? fromRow(row, person) : null;
}

/** Some Posts by their ids, for the Administrator, with how many times each one was edited. */
export async function postsById(database: Database, person: Person, ids: string[]): Promise<Map<string, { post: Post; edits: number }>> {
  const rows = await postsFor(database, person).where(inArray(post.id, ids));
  return new Map(rows.map((row) => [row.post.id, { post: fromRow(row, person), edits: row.post.edits }]));
}

/** All the Posts of a person, also those that have passed, the newest first. */
export async function myPosts(database: Database, person: Person): Promise<Post[]> {
  const rows = await postsFor(database, person).where(eq(post.userId, person.id)).orderBy(desc(post.publishedAt), desc(post.id));
  return rows.map((row) => fromRow(row, person));
}

export type FeedAsked = {
  person: Person | null;
  /** The zone of whoever looks, or `null` while it is not known, as when the server draws a page for a visitor. */
  timeZone: string | null;
  now: Date;
  /** Without it, the whole Feed. */
  search?: FeedSearch | undefined;
} & Partial<Had>;

/** Some Posts of the Feed, and whether there are others after them. */
export type FeedPage = { posts: Post[]; more: boolean };

/**
 * The next Posts of the Feed, besides the ones that whoever asks already has. Without a zone, it gives twenty that have passed nowhere, and
 * among them those that may have passed for whoever looks, for the browser to decide.
 */
export async function feedPage(database: Database, { person, timeZone, now, search = wholeFeed, after, had = [] }: FeedAsked): Promise<FeedPage> {
  const posts: Post[] = [];
  let certain = 0;
  const asked = { now, timeZone: timeZone ?? anywhereOnEarth, only: lookingFor(search), after };
  const next = search.order === 'newest' ? currentPosts(database, person, asked) : mostVotedPosts(database, person, { ...asked, had });
  for await (const found of next) {
    if (certain === pageSize) return { posts, more: true };
    posts.push(found);
    if (timeZone || aheadEverywhere(found, now)) certain += 1;
  }
  return { posts, more: false };
}

/** The newest Post still ahead for a person that has the same link as something they are going to publish. */
export async function postWithLink(database: Database, person: Person | null, link: string | null | undefined, now: Date): Promise<Post | null> {
  const same = comparableLink(link);
  if (!same) return null;
  const timeZone = person?.timeZone ?? anywhereOnEarth;
  for await (const found of currentPosts(database, person, { now, timeZone, only: eq(post.comparableLink, same) })) return found;
  return null;
}

/** An Opportunity that can be published, or that already has a Post, or that is a copy of one that is still ahead. */
export type Publishable = Opportunity & { postId: string | null; original: Original | null };

/** What the person can choose to publish, the last one added first. What has passed is not there. */
export async function publishable(database: Database, person: Person, now: Date): Promise<Publishable[]> {
  const original = alias(post, 'original');
  const rows = await database
    .select({ opportunity, postId: post.id, original, hidden: hidden(original) })
    .from(opportunity)
    .leftJoin(post, eq(post.opportunityId, opportunity.id))
    .leftJoin(original, eq(original.id, opportunity.postId))
    .where(eq(opportunity.userId, person.id))
    .orderBy(desc(opportunity.createdAt), opportunity.id);
  return rows
    .map(({ opportunity: row, postId, original, hidden }) => {
      const isCopy = !postId && original && isAhead(contentOf(original), now, person.timeZone);
      return { ...opportunityFromRow(row), postId, original: isCopy ? { id: original.id, hidden } : null };
    })
    .filter((one) => isAhead(one, now, person.timeZone));
}

type Current = Pick<FeedAsked, 'now' | 'after'> & { timeZone: string; only?: SQL };

/** How many Posts are looked at one by one before asking the indexes for the ones that match. */
const nearby = 1000;

/**
 * The Posts that have not passed in a zone, the newest first. Postgres leaves out by their last day those that
 * have passed everywhere, however many there are, and the rule decides about the few of these days.
 *
 * What many Posts have is found at once among the nearby ones. When it is not there, few have it, and the indexes
 * give them all, to be put in order. Postgres alone would have to guess which of the two ways is the short one,
 * and a wrong guess reads the whole table: anyone can ask for that.
 */
async function* currentPosts(database: Database, person: Person | null, { now, timeZone, after, only }: Current): AsyncGenerator<Post> {
  const batch = 2 * pageSize;
  const matches = and(inTheFeed(now), only);
  const newest = sql`order by ${post.publishedAt} desc, ${post.id} desc`;
  let last = after;
  while (true) {
    const older = last ? sql`(${post.publishedAt}, ${post.id}) < (${last.publishedAt.toISOString()}::timestamptz, ${last.id})` : sql`true`;
    const inOrder = (ids: SQL) =>
      postsFor(database, person)
        .where(sql`${post.id} in (${ids})`)
        .orderBy(desc(post.publishedAt), desc(post.id));

    const near = sql`select * from ${post} where ${older} ${newest} limit ${nearby}`;
    let rows = await inOrder(sql`select ${post.id} from (${near}) as ${post} where ${matches} ${newest} limit ${batch}`);
    if (rows.length < batch) {
      const all = sql`select ${post.id}, ${post.publishedAt} from ${post} where ${matches} and ${older}`;
      rows = await inOrder(sql`with ${post} as materialized (${all}) select ${post.id} from ${post} ${newest} limit ${batch}`);
    }
    for (const row of rows) {
      const found = fromRow(row, person);
      if (isAhead(found, now, timeZone)) yield found;
    }
    if (rows.length < batch) return;
    last = rows.at(-1)!.post;
  }
}

/**
 * The Posts that have not passed in a zone and that whoever asks does not have, the most voted first. As the newest
 * ones, but what has passed may have the most Upvotes, so not even the nearby ones can be read without leaving it
 * out: the index of this order has the last day of each one.
 */
async function* mostVotedPosts(database: Database, person: Person | null, { now, timeZone, after, had, only }: Current & Pick<Had, 'had'>): AsyncGenerator<Post> {
  const batch = 2 * pageSize;
  const order = sql`order by ${post.upvotes} desc, ${post.publishedAt} desc, ${post.id} desc`;
  let last = after;
  let given = had;
  while (true) {
    const next = and(
      inTheFeed(now),
      last && sql`(${post.upvotes}, ${post.publishedAt}, ${post.id}) < (${last.upvotes}, ${last.publishedAt.toISOString()}::timestamptz, ${last.id})`,
      sql`${post.id} <> all (${sql.param(given)}::text[])`,
    );
    const inOrder = (ids: SQL) =>
      postsFor(database, person)
        .where(sql`${post.id} in (${ids})`)
        .orderBy(desc(post.upvotes), desc(post.publishedAt), desc(post.id));

    const near = sql`select * from ${post} where ${next} ${order} limit ${only ? nearby : batch}`;
    let rows = await inOrder(sql`select ${post.id} from (${near}) as ${post} where ${only ?? sql`true`} ${order} limit ${batch}`);
    if (only && rows.length < batch) {
      const all = sql`select ${post.id}, ${post.upvotes}, ${post.publishedAt} from ${post} where ${and(next, only)}`;
      rows = await inOrder(sql`with ${post} as materialized (${all}) select ${post.id} from ${post} ${order} limit ${batch}`);
    }
    for (const row of rows) {
      const found = fromRow(row, person);
      if (isAhead(found, now, timeZone)) yield found;
    }
    if (rows.length < batch) return;
    last = rows.at(-1)!.post;
    given = [...given, ...rows.map(({ post: { id } }) => id)];
  }
}

/** Leaves out what has passed everywhere, and what is hidden, also for its author. */
const inTheFeed = (now: Date) => and(sql`${lastDayOf(post)} >= ${calendarDay(now, anywhereOnEarth)}::date`, notHidden)!;

/** Without what is only for the indexes, which can be as long as all the rest. */
const columns = { ...getTableColumns(post), searchable: sql<string>`''` };

/** Posts with their author, and whether whoever looks has upvoted each one. The hidden ones are there only for their author. */
const postsFor = (database: Database, person: Person | null) =>
  database
    .select({ post: columns, author: user.publicName, upvoted: upvotedBy(person) })
    .from(post)
    .innerJoin(user, and(eq(post.userId, user.id), or(isNull(user.blockedAt), person ? eq(user.id, person.id) : undefined)))
    .$dynamic();

const upvotedBy = (person: Person | null) =>
  person
    ? sql<boolean>`exists (select from ${upvote} where ${upvote.postId} = ${post.id} and ${upvote.userId} = ${person.id})`
    : sql<boolean>`false`;

type Row = { post: typeof post.$inferSelect; author: string; upvoted: boolean };

/** Written field by field, so that a new column is never public by itself. */
const fromRow = ({ post: row, author, upvoted }: Row, person: Person | null): Post => ({
  ...contentOf(row),
  id: row.id,
  author,
  publishedAt: row.publishedAt,
  editedAt: row.editedAt,
  mine: row.userId === person?.id,
  upvotes: row.upvotes,
  upvoted,
});

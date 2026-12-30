import { and, asc, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { notice, post, report, user } from '@/database/schema';
import { emailAddress } from '@/rules/email';
import { readRemoval, type Reason, type ReasonDraft, type ReasonProblem } from '@/rules/report';
import { notHidden, setBlocked } from './block';
import type { Transaction } from './email-quota';
import { deleteForGood, postsById, type Post } from './feed';
import { lockAccount } from './lock-account';
import type { Person } from './sign-in';

/** Gives an account the mark of the Administrator, unless it is blocked, or takes it away. Only a command on the server calls it. */
export async function setAdministrator(database: Database, email: string, administrator: boolean): Promise<'done' | 'blocked' | 'no-account'> {
  const address = emailAddress(email);
  if (!address) return 'no-account';
  const { rowCount } = await database
    .update(user)
    .set({ administrator })
    .where(and(eq(user.email, address), administrator ? isNull(user.blockedAt) : undefined));
  if (rowCount) return 'done';
  return (await database.$count(user, eq(user.email, address))) ? 'blocked' : 'no-account';
}

/** The emails of who has the mark, for that same command. */
export async function administrators(database: Database): Promise<string[]> {
  const rows = await database.select({ email: user.email }).from(user).where(eq(user.administrator, true)).orderBy(user.email);
  return rows.map(({ email }) => email);
}

/** Asked each time, so that taking the mark away works at once. */
async function isAdministrator(database: Database | Transaction, person: Person): Promise<boolean> {
  return (await database.$count(user, and(eq(user.id, person.id), eq(user.administrator, true)))) > 0;
}

/** A Post that someone has reported, as anyone can read it. */
export type ReportedPost = {
  post: Post;
  /** Which version of it this is, for a decision to be about this one. */
  seenEdits: number;
  /** Not whoever has the mark of the Administrator too. */
  canBlock: boolean;
  /** Those that wait, the oldest first. They never say whose they are. */
  reports: {
    id: number;
    reason: Reason;
    words: string | null;
    /** Whether whoever reported it had seen what it said before its author last edited it. */
    beforeEdit: boolean;
  }[];
};

const waiting = and(isNotNull(report.postId), isNull(report.dismissedEdits));

/** What waits for the Administrator, what has waited longest first. While a Post is hidden, its Reports do not wait. For anyone else, nothing: they are not even told that it exists. */
export async function reportedPosts(database: Database, person: Person): Promise<ReportedPost[] | null> {
  if (!(await isAdministrator(database, person))) return null;
  const reports = await database
    .select({ id: report.id, postId: report.postId, reason: report.reason, words: report.words, seenEdits: report.seenEdits })
    .from(report)
    .where(waiting)
    .orderBy(asc(report.id));
  const ofEach = Map.groupBy(reports, ({ postId }) => postId!);
  const posts = await postsById(database, person, [...ofEach.keys()]);
  const marked = await database
    .select({ id: post.id })
    .from(post)
    .innerJoin(user, and(eq(user.id, post.userId), eq(user.administrator, true)))
    .where(inArray(post.id, [...ofEach.keys()]));
  return [...ofEach].flatMap(([id, all]) => {
    const found = posts.get(id);
    if (!found) return [];
    const { post, edits } = found;
    const reports = all.map(({ id, reason, words, seenEdits }) => ({ id, reason, words, beforeEdit: seenEdits < edits }));
    return [{ post, seenEdits: edits, canBlock: !marked.some((one) => one.id === id), reports }];
  });
}

/** How many Posts wait for the Administrator, or nothing for anyone else. */
export async function postsToReview(database: Database, person: Person): Promise<number | null> {
  if (!(await isAdministrator(database, person))) return null;
  return postsWaiting(database);
}

/** The same number, for what Techie does by itself. */
export async function postsWaiting(database: Database): Promise<number> {
  return database.$count(post, and(notHidden, inArray(post.id, database.select({ id: report.postId }).from(report).where(waiting))));
}

/** What the Administrator had in front of them when they decided. */
export type Seen = { postId: string; seenEdits: number };

export type Decided =
  | 'done'
  /** Its author has edited it since: nothing is decided about what the Administrator has not seen. */
  | 'changed'
  /** Its author, or another decision, has already deleted it. */
  | 'gone'
  /** For whoever is not the Administrator. */
  | 'not-found';

/** Leaves a Post where it is, and answers those Reports. One that arrived meanwhile goes on waiting. */
export async function dismissReports(database: Database, person: Person, { reports, ...seen }: Seen & { reports: number[] }): Promise<Decided> {
  return database.transaction(async (transaction) => {
    const stands = await asItWasSeen(transaction, person, seen);
    if (typeof stands === 'string') return stands;
    await transaction
      .update(report)
      .set({ dismissedEdits: seen.seenEdits })
      .where(and(eq(report.postId, seen.postId), inArray(report.id, reports), waiting));
    return 'done';
  });
}

/** Deletes a Post for good and leaves its author a notice with the reason, which says nothing of the Reports. */
export async function takeDownPost(
  database: Database,
  person: Person,
  { reason, words, ...seen }: Seen & ReasonDraft,
  now: Date,
): Promise<{ is: Decided } | { is: 'wrong'; problem: ReasonProblem }> {
  const read = readRemoval({ reason, words });
  return database.transaction(async (transaction) => {
    const stands = await asItWasSeen(transaction, person, seen);
    if (typeof stands === 'string') return { is: stands };
    if (read.is === 'wrong') return read;
    await deleteForGood(transaction, stands.author, seen.postId, now);
    await transaction.insert(notice).values({ userId: stands.author, postTitle: stands.title, reason: read.reason, words: read.words, createdAt: now });
    return { is: 'done' };
  });
}

/**
 * Blocks the author of a Post, because of what it says. Their Posts are hidden and their Upvotes do not count until
 * it is undone. Nobody blocks whoever has the mark, so nobody blocks themselves either: first the command takes it away.
 */
export async function blockAuthor(database: Database, person: Person, { postId, seenEdits }: Seen, now: Date): Promise<Decided | 'administrator'> {
  return database.transaction(async (transaction) => {
    if (!(await isAdministrator(transaction, person))) return 'not-found';
    const [written] = await transaction.select({ author: post.userId }).from(post).where(eq(post.id, postId));
    // Nothing changes a Post without locking its author. The Post itself is not locked: `setBlocked` locks others, in order.
    if (!written || !(await lockAccount(transaction, written.author))) return 'gone';
    const [found] = await transaction
      .select({ edits: post.edits, blockedAt: user.blockedAt, administrator: user.administrator })
      .from(post)
      .innerJoin(user, eq(user.id, post.userId))
      .where(eq(post.id, postId));
    if (!found) return 'gone';
    if (found.administrator) return 'administrator';
    if (found.edits !== seenEdits) return 'changed';
    if (!found.blockedAt) await setBlocked(transaction, written.author, now);
    return 'done';
  });
}

/** Undoes it: the account can do everything again, and its Posts and Upvotes are back. */
export async function unblockAccount(database: Database, person: Person, accountId: string): Promise<Exclude<Decided, 'changed'>> {
  return database.transaction(async (transaction) => {
    if (!(await isAdministrator(transaction, person))) return 'not-found';
    if (!(await lockAccount(transaction, accountId))) return 'gone';
    if (await transaction.$count(user, and(eq(user.id, accountId), isNotNull(user.blockedAt)))) await setBlocked(transaction, accountId, null);
    return 'done';
  });
}

/** An account that is blocked, with what anyone could know of it. */
export type BlockedAccount = {
  id: string;
  publicName: string;
  blockedAt: Date;
  /** How many Posts are hidden. */
  posts: number;
};

/** Who is blocked, the last one first. For anyone but the Administrator, nothing. */
export async function blockedAccounts(database: Database, person: Person): Promise<BlockedAccount[] | null> {
  if (!(await isAdministrator(database, person))) return null;
  const rows = await database
    .select({ id: user.id, publicName: user.publicName, blockedAt: user.blockedAt, posts: database.$count(post, eq(post.userId, user.id)) })
    .from(user)
    .where(isNotNull(user.blockedAt))
    .orderBy(desc(user.blockedAt), user.id);
  return rows.map((row) => ({ ...row, blockedAt: row.blockedAt! }));
}

/** Locks a Post, if the Administrator is deciding about what it says now. If not, it says why. */
async function asItWasSeen(transaction: Transaction, person: Person, { postId, seenEdits }: Seen): Promise<{ author: string; title: string } | Decided> {
  if (!(await isAdministrator(transaction, person))) return 'not-found';
  const [written] = await transaction.select({ author: post.userId }).from(post).where(eq(post.id, postId));
  // First its author and then the Post, as whoever deletes or publishes theirs, so that neither waits for the other.
  if (!written || !(await lockAccount(transaction, written.author))) return 'gone';
  const [found] = await transaction.select({ title: post.title, edits: post.edits }).from(post).where(eq(post.id, postId)).for('update');
  if (!found) return 'gone';
  return found.edits === seenEdits ? { ...written, title: found.title } : 'changed';
}

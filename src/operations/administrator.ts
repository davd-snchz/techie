import { and, asc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { notice, post, report, user } from '@/database/schema';
import { emailAddress } from '@/rules/email';
import { readRemoval, type Reason, type ReasonDraft, type ReasonProblem } from '@/rules/report';
import type { Transaction } from './email-quota';
import { deleteForGood, lockAccount, postsById, type Post } from './feed';
import type { Person } from './sign-in';

/** Gives an account the mark of the Administrator, or takes it away. Only a command on the server calls it. */
export async function setAdministrator(database: Database, email: string, administrator: boolean): Promise<'done' | 'no-account'> {
  const address = emailAddress(email);
  if (!address) return 'no-account';
  const { rowCount } = await database.update(user).set({ administrator }).where(eq(user.email, address));
  return rowCount ? 'done' : 'no-account';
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

/** What waits for the Administrator, what has waited longest first. For anyone else, nothing: they are not even told that it exists. */
export async function reportedPosts(database: Database, person: Person): Promise<ReportedPost[] | null> {
  if (!(await isAdministrator(database, person))) return null;
  const reports = await database
    .select({ id: report.id, postId: report.postId, reason: report.reason, words: report.words, seenEdits: report.seenEdits })
    .from(report)
    .where(waiting)
    .orderBy(asc(report.id));
  const ofEach = Map.groupBy(reports, ({ postId }) => postId!);
  const posts = await postsById(database, person, [...ofEach.keys()]);
  return [...ofEach].flatMap(([id, all]) => {
    const found = posts.get(id);
    if (!found) return [];
    const { post, edits } = found;
    return [{ post, seenEdits: edits, reports: all.map(({ id, reason, words, seenEdits }) => ({ id, reason, words, beforeEdit: seenEdits < edits })) }];
  });
}

/** How many Posts wait for the Administrator, or nothing for anyone else. */
export async function postsToReview(database: Database, person: Person): Promise<number | null> {
  if (!(await isAdministrator(database, person))) return null;
  return postsWaiting(database);
}

/** The same number, for what Techie does by itself. */
export async function postsWaiting(database: Database): Promise<number> {
  return database.$count(post, inArray(post.id, database.select({ id: report.postId }).from(report).where(waiting)));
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

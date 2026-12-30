import { and, desc, eq, gt, gte, isNull, lte, or } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { notice, post, report } from '@/database/schema';
import { readReport, type Reason, type ReasonDraft, type ReasonProblem } from '@/rules/report';
import { isBlocked, notHidden } from './block';
import type { Transaction } from './email-quota';
import { aDayBefore } from './feed';
import { lockAccount } from './lock-account';
import type { Person } from './sign-in';

export type ReportLimits = {
  /** How many Posts a person can report in 24 hours. */
  reportsPerDay: number;
};

export type NotReportable =
  /** Theirs is still waiting, or was dismissed and the Post has not changed since. */
  | { is: 'already' }
  /** A person deletes their own Post instead. */
  | { is: 'own' }
  /** The Administrator has blocked who asks. */
  | { is: 'blocked' }
  /** Also if it is hidden. */
  | { is: 'not-found' };

export type ReportDraft = ReasonDraft & {
  /** What `postToReport` gave when they saw the Post. */
  seenEdits: number;
};

export type Reported = { is: 'reported' } | { is: 'wrong'; problem: ReasonProblem } | { is: 'too-many' } | NotReportable;

/** Whether a person can report a Post, also once it has passed, and which version of it they are looking at. */
export async function postToReport(database: Database, person: Person, id: string): Promise<{ is: 'reportable'; seenEdits: number } | NotReportable> {
  const [found] = await database.select(asSeen).from(post).where(and(eq(post.id, id), notHidden));
  return standingWith(database, person, id, found);
}

/** Tells the Administrator that a Post should not be in the Feed. The Post stays there, and its author is told nothing. */
export async function reportPost(database: Database, person: Person, id: string, draft: ReportDraft, now: Date, limits: ReportLimits): Promise<Reported> {
  const read = readReport(draft);

  return database.transaction(async (transaction) => {
    // Until the transaction ends the person reports nothing else, so that several at once do not all see room for one more, and is not blocked.
    if (!(await lockAccount(transaction, person.id))) return { is: 'not-found' };
    // Nor does the Post change.
    const [found] = await transaction.select(asSeen).from(post).where(and(eq(post.id, id), notHidden)).for('share');
    const stands = await standingWith(transaction, person, id, found);
    if (stands.is !== 'reportable') return stands;
    if (read.is === 'wrong') return read;

    const today = await transaction.$count(report, and(eq(report.userId, person.id), gt(report.reportedAt, aDayBefore(now))));
    if (today >= limits.reportsPerDay) return { is: 'too-many' };

    // It comes from a browser, which can say anything.
    const seenEdits = Number.isInteger(draft.seenEdits) ? Math.min(Math.max(draft.seenEdits, 0), stands.seenEdits) : stands.seenEdits;
    await transaction.insert(report).values({ userId: person.id, postId: id, seenEdits, reason: read.reason, words: read.words, reportedAt: now });
    return { is: 'reported' };
  });
}

const asSeen = { author: post.userId, edits: post.edits };

async function standingWith(database: Database | Transaction, person: Person, id: string, found: { author: string; edits: number } | undefined) {
  if (await isBlocked(database, person)) return { is: 'blocked' } as const;
  if (!found) return { is: 'not-found' } as const;
  if (found.author === person.id) return { is: 'own' } as const;
  const theirs = await database
    .select({ dismissedEdits: report.dismissedEdits })
    .from(report)
    .where(and(eq(report.postId, id), eq(report.userId, person.id)));
  const reopened = theirs.every(({ dismissedEdits }) => dismissedEdits !== null && dismissedEdits < found.edits);
  return reopened ? ({ is: 'reportable', seenEdits: found.edits } as const) : ({ is: 'already' } as const);
}

/** The Posts that a person has reported and cannot report again, for them alone. */
export async function reportedBy(database: Database, person: Person): Promise<string[]> {
  const rows = await database
    .selectDistinct({ id: post.id })
    .from(report)
    .innerJoin(post, eq(report.postId, post.id))
    .where(and(eq(report.userId, person.id), or(isNull(report.dismissedEdits), gte(report.dismissedEdits, post.edits))));
  return rows.map(({ id }) => id);
}

/**
 * Forgets the Reports whose Post no longer exists, once they do not count for the limit of a day, and says how many.
 * Those of a Post that exists are kept: see `report` in the schema.
 */
export async function forgetReports(database: Database, now: Date): Promise<number> {
  const forgotten = await database
    .delete(report)
    .where(and(isNull(report.postId), lte(report.reportedAt, aDayBefore(now))))
    .returning({ id: report.id });
  return forgotten.length;
}

/** What tells a person that the Administrator deleted a Post of theirs. The one of a block comes from their account. */
export type Notice = { id: number; postTitle: string; reason: Reason; words: string | null };

/** What the person has not closed yet, the newest first. */
export async function notices(database: Database, person: Person): Promise<Notice[]> {
  return database
    .select({ id: notice.id, postTitle: notice.postTitle, reason: notice.reason, words: notice.words })
    .from(notice)
    .where(eq(notice.userId, person.id))
    .orderBy(desc(notice.id));
}

/** Once it is read there is no need to keep it. */
export async function closeNotice(database: Database, person: Person, id: number): Promise<void> {
  await database.delete(notice).where(and(eq(notice.id, id), eq(notice.userId, person.id)));
}

import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity, post } from '@/database/schema';
import {
  readChanges,
  readOpportunity,
  sent,
  type OpportunityChanges,
  type OpportunityContent,
  type OpportunityDraft,
  type Problem,
  type ReadOpportunity,
  type Status,
} from '@/rules/opportunity';
import type { Comparable } from '@/rules/possible-duplicate';
import { contentColumns, contentOf } from './content';
import type { Transaction } from './email-quota';
import { lockAccount } from './lock-account';
import type { Person } from './sign-in';

export type Opportunity = OpportunityContent & {
  id: string;
  status: Status;
  /** Which Connected AI added it, by the name that it gives itself if it has one, and when. */
  addedByAi: ByAi | null;
  /** The same of the last time that one changed it, even if the person has changed it since. */
  editedByAi: ByAi | null;
  /** When the person added it from the Feed, and the Post that it is a copy of. If that was deleted, there is no `postId`. */
  fromFeed: { postId: string | null; at: Date } | null;
  /** Whether any of its words came from the Feed, even if they have changed since or this is a duplicate. */
  textFromFeed: boolean;
};

type ByAi = { name: string | null; at: Date };

/** What is going to be saved. What is not said about where it came from is that it came from nowhere. */
type NewOpportunity = OpportunityContent & Pick<Opportunity, 'status'> & Partial<Pick<Opportunity, 'addedByAi' | 'fromFeed' | 'textFromFeed'>>;

export type CreatedOpportunity = { is: 'created'; id: string } | { is: 'wrong'; problems: Problem[] };

/** Saves a new Opportunity in the Timeline of a person, as pending. */
export async function createOpportunity(
  database: Database,
  person: Person,
  draft: OpportunityDraft,
  now: Date,
): Promise<CreatedOpportunity> {
  const read = readOpportunity(draft, person.timeZone);
  if (read.is === 'wrong') return read;

  const { id } = await insertOpportunity(database, person, { ...read.opportunity, status: 'pending', addedByAi: null }, now);
  return { is: 'created', id };
}

/** Saves what has already been read, for the operations that create. */
export async function insertOpportunity(
  database: Pick<Database, 'insert'>,
  person: Person,
  content: NewOpportunity,
  now: Date,
): Promise<Opportunity> {
  const id = randomUUID();
  const { status, addedByAi = null, fromFeed = null, textFromFeed = !!fromFeed } = content;
  const origin = {
    addedByAiAt: addedByAi?.at,
    addedByAiName: addedByAi?.name,
    addedFromFeedAt: fromFeed?.at,
    postId: fromFeed?.postId,
    textFromFeed,
  };
  await database
    .insert(opportunity)
    .values({ ...contentColumns(content), ...origin, id, userId: person.id, status, createdAt: now, updatedAt: now });
  return { ...content, id, addedByAi, editedByAi: null, fromFeed, textFromFeed };
}

/** What is changed, Status included. */
export type Changes = OpportunityChanges & { status?: Status | undefined };

type NotFound = { is: 'not-found' };

export type UpdatedOpportunity =
  | { is: 'updated'; before: Opportunity; after: Opportunity }
  | { is: 'wrong'; problems: Problem[] }
  | NotFound;

/** Changes an Opportunity of the person at any time, also once it has passed. If two do it at once, the last one wins. */
export async function updateOpportunity(
  database: Database,
  person: Person,
  id: string,
  changes: Changes,
  now: Date,
): Promise<UpdatedOpportunity> {
  return database.transaction(async (transaction) => {
    const change = await readChange(transaction, person, id, changes);
    if (change.is === 'not-found') return change;
    const { before, after } = change;
    if (after.is === 'wrong') return after;
    await saveChange(transaction, person, after.opportunity, now);
    return { is: 'updated', before, after: after.opportunity };
  });
}

/** What an Opportunity of the person would be with some changes, right or not. `draft` is that as it was written. */
export type Change = {
  is: 'read';
  before: Opportunity;
  draft: OpportunityDraft & { status: Status };
  after: Extract<ReadOpportunity, { is: 'wrong' }> | { is: 'right'; opportunity: Opportunity };
};

/** Reads a change, for the operations that save it. Nobody else changes the Opportunity until the transaction ends. */
export async function readChange(transaction: Transaction, person: Person, id: string, changes: Changes): Promise<Change | NotFound> {
  const [row] = await transaction.select().from(opportunity).where(ownedBy(person, id)).for('update');
  if (!row) return { is: 'not-found' };

  const before = fromRow(row);
  const { status = before.status, ...described } = sent(changes);
  const { draft, read } = readChanges(before, described, person.timeZone);
  const after = read.is === 'wrong' ? read : { is: 'right' as const, opportunity: { ...before, ...read.opportunity, status } };
  return { is: 'read', before, draft: { ...draft, status }, after };
}

/** Saves what `readChange` has found right, in the same transaction. */
export async function saveChange(transaction: Transaction, person: Person, after: Opportunity, now: Date): Promise<void> {
  const { status, editedByAi } = after;
  const origin = { editedByAiAt: editedByAi?.at ?? null, editedByAiName: editedByAi?.name ?? null };
  await transaction
    .update(opportunity)
    .set({ ...contentColumns(after), ...origin, status, updatedAt: now })
    .where(ownedBy(person, after.id));
}

/**
 * Saves a copy of an Opportunity of the person, pending and with its `changes`. Only what describes it is
 * copied, never where it came from nor its Post. Only an AI is told if its words came from the Feed.
 */
export async function duplicateOpportunity(
  database: Database,
  person: Person,
  id: string,
  changes: Partial<OpportunityDraft>,
  now: Date,
): Promise<CreatedOpportunity | NotFound> {
  const original = await openOpportunity(database, person, id);
  if (!original) return { is: 'not-found' };
  const read = readOpportunity({ ...original, ...sent(changes) }, person.timeZone);
  if (read.is === 'wrong') return read;

  const { textFromFeed } = original;
  const { id: copy } = await insertOpportunity(database, person, { ...read.opportunity, status: 'pending', textFromFeed }, now);
  return { is: 'created', id: copy };
}

/** Deletes an Opportunity of the person for good. Asking first is for whoever calls it. */
export async function deleteOpportunity(database: Database, person: Person, id: string): Promise<'deleted' | 'not-found'> {
  return database.transaction(async (transaction) => {
    // Postgres takes it away from its Post, which is locked first, in the same order as `deleteAccounts`.
    await lockAccount(transaction, person.id);
    await transaction.select({ id: post.id }).from(post).where(and(eq(post.opportunityId, id), eq(post.userId, person.id))).for('no key update');
    const deleted = await transaction.delete(opportunity).where(ownedBy(person, id)).returning({ id: opportunity.id });
    return deleted.length > 0 ? 'deleted' : 'not-found';
  });
}

/** An Opportunity of the person. The answer is the same for someone else's as for one that does not exist. */
export async function openOpportunity(database: Database, person: Person, id: string): Promise<Opportunity | null> {
  const [row] = await database
    .select()
    .from(opportunity)
    .where(ownedBy(person, id));
  return row ? fromRow(row) : null;
}

/** What the person keeps in their Timeline, pending or applied, also once it has passed. The oldest one first. */
export async function timelineOpportunities(database: Database, person: Person): Promise<Opportunity[]> {
  const rows = await database
    .select()
    .from(opportunity)
    .where(and(eq(opportunity.userId, person.id), ne(opportunity.status, 'discarded')))
    .orderBy(opportunity.createdAt, opportunity.id);
  return rows.map(fromRow);
}

/** What the person has discarded, the last one changed first. It is in no other list. */
export async function discardedOpportunities(database: Database, person: Person): Promise<Opportunity[]> {
  const rows = await database
    .select()
    .from(opportunity)
    .where(and(eq(opportunity.userId, person.id), eq(opportunity.status, 'discarded')))
    .orderBy(desc(opportunity.updatedAt), opportunity.id);
  return rows.map(fromRow);
}

/**
 * All that the person has, whatever its Status, to look for a possible duplicate of what is going to enter their
 * Timeline. The latest goes first. `except` is the original of a duplicate, which is no surprise.
 */
export async function comparableOpportunities(
  database: Pick<Database, 'select'>,
  person: Person,
  { except }: { except?: string } = {},
): Promise<Comparable[]> {
  const rows = await database
    .select()
    .from(opportunity)
    .where(and(eq(opportunity.userId, person.id), except ? ne(opportunity.id, except) : undefined))
    .orderBy(desc(opportunity.createdAt), opportunity.id);
  return rows
    .map(fromRow)
    .map(({ id, title, status, link, applicationWindow, event, textFromFeed }) => ({ id, title, status, link, applicationWindow, event, textFromFeed }));
}

const ownedBy = (person: Person, id: string) => and(eq(opportunity.id, id), eq(opportunity.userId, person.id));

export const fromRow = (row: typeof opportunity.$inferSelect): Opportunity => ({
  id: row.id,
  status: row.status,
  ...contentOf(row),
  addedByAi: row.addedByAiAt && { name: row.addedByAiName, at: row.addedByAiAt },
  editedByAi: row.editedByAiAt && { name: row.editedByAiName, at: row.editedByAiAt },
  fromFeed: row.addedFromFeedAt && { postId: row.postId, at: row.addedFromFeedAt },
  textFromFeed: row.textFromFeed,
});

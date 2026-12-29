import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { hasTime } from '@/rules/exact-date';
import {
  readChanges,
  readOpportunity,
  sent,
  type ExactDate,
  type OpportunityChanges,
  type OpportunityContent,
  type OpportunityDraft,
  type Problem,
  type ReadOpportunity,
  type Status,
} from '@/rules/opportunity';
import type { Comparable } from '@/rules/possible-duplicate';
import type { Transaction } from './email-quota';
import type { Person } from './sign-in';

export type Opportunity = OpportunityContent & {
  id: string;
  status: Status;
  /** Which Connected AI added it, by the name that it gives itself if it has one, and when. */
  addedByAi: ByAi | null;
  /** The same of the last time that one changed it, even if the person has changed it since. */
  editedByAi: ByAi | null;
};

type ByAi = { name: string | null; at: Date };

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
  content: Omit<Opportunity, 'id' | 'editedByAi'>,
  now: Date,
): Promise<Opportunity> {
  const id = randomUUID();
  const { status, addedByAi } = content;
  const origin = { addedByAiAt: addedByAi?.at, addedByAiName: addedByAi?.name };
  await database
    .insert(opportunity)
    .values({ ...columns(content), ...origin, id, userId: person.id, status, createdAt: now, updatedAt: now });
  return { ...content, id, editedByAi: null };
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
    .set({ ...columns(after), ...origin, status, updatedAt: now })
    .where(ownedBy(person, after.id));
}

/**
 * Saves a copy of an Opportunity of the person, pending and with its `changes`. Only what describes it is
 * copied, never where it came from nor its Post.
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
  return createOpportunity(database, person, { ...original, ...sent(changes) }, now);
}

/** Deletes an Opportunity of the person for good. Asking first is for whoever calls it. */
export async function deleteOpportunity(database: Database, person: Person, id: string): Promise<'deleted' | 'not-found'> {
  const deleted = await database.delete(opportunity).where(ownedBy(person, id)).returning({ id: opportunity.id });
  return deleted.length > 0 ? 'deleted' : 'not-found';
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
  return rows.map(fromRow).map(({ id, title, status, link, applicationWindow, event }) => ({ id, title, status, link, applicationWindow, event }));
}

const ownedBy = (person: Person, id: string) => and(eq(opportunity.id, id), eq(opportunity.userId, person.id));

function columns({ title, applicationWindow, event, link, category, mode, place, description }: OpportunityContent) {
  const opens = dateColumns(applicationWindow?.opens);
  const closes = dateColumns(applicationWindow?.closes);
  const starts = dateColumns(event?.starts);
  const ends = dateColumns(event?.ends);
  return {
    title,
    opensOn: opens.on,
    opensTime: opens.time,
    opensTimeZone: opens.timeZone,
    closesOn: closes.on,
    closesTime: closes.time,
    closesTimeZone: closes.timeZone,
    startsOn: starts.on,
    startsTime: starts.time,
    startsTimeZone: starts.timeZone,
    endsOn: ends.on,
    endsTime: ends.time,
    endsTimeZone: ends.timeZone,
    link,
    category,
    mode,
    place,
    description,
  };
}

function dateColumns(date: ExactDate | null | undefined) {
  if (!date) return { on: null, time: null, timeZone: null };
  return hasTime(date) ? { on: date.date, time: date.time, timeZone: date.timeZone } : { on: date.date, time: null, timeZone: null };
}

export function fromRow(row: typeof opportunity.$inferSelect): Opportunity {
  const { id, title, status, link, category, mode, place, description } = row;
  const closes = fromColumns(row.closesOn, row.closesTime, row.closesTimeZone);
  const starts = fromColumns(row.startsOn, row.startsTime, row.startsTimeZone);
  return {
    id,
    title,
    status,
    applicationWindow: closes && { opens: fromColumns(row.opensOn, row.opensTime, row.opensTimeZone), closes },
    event: starts && { starts, ends: fromColumns(row.endsOn, row.endsTime, row.endsTimeZone) },
    link,
    category,
    mode,
    place,
    description,
    addedByAi: row.addedByAiAt && { name: row.addedByAiName, at: row.addedByAiAt },
    editedByAi: row.editedByAiAt && { name: row.editedByAiName, at: row.editedByAiAt },
  };
}

function fromColumns(date: string | null, time: string | null, timeZone: string | null): ExactDate | null {
  if (!date) return null;
  // Postgres also gives the seconds, which nobody has written.
  return time && timeZone ? { date, time: time.slice(0, 5), timeZone } : { date };
}

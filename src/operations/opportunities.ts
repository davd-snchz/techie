import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { readOpportunity, type OpportunityContent, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import type { Comparable } from '@/rules/possible-duplicate';
import { contentColumns, contentOf } from './content';
import type { Transaction } from './email-quota';
import type { Person } from './sign-in';

export type Opportunity = OpportunityContent & { id: string; status: Status };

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

  return { is: 'created', id: await insertOpportunity(database, person, read.opportunity, now) };
}

/** Saves what has already been read, as pending. Gives its id. */
export async function insertOpportunity(database: Database | Transaction, person: Person, content: OpportunityContent, now: Date): Promise<string> {
  const id = randomUUID();
  const kept = { ...contentColumns(content), id, userId: person.id, status: 'pending', createdAt: now, updatedAt: now } as const;
  await database.insert(opportunity).values(kept);
  return id;
}

/** What is changed, Status included. What is left out stays as it was, and `null` takes a part away. */
export type OpportunityChanges = Partial<OpportunityDraft & { status: Status }>;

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
  changes: OpportunityChanges,
  now: Date,
): Promise<UpdatedOpportunity> {
  return database.transaction(async (transaction) => {
    // Nobody else changes it until this ends, so that what is left out is as the last one left it.
    const [row] = await transaction.select().from(opportunity).where(ownedBy(person, id)).for('update');
    if (!row) return { is: 'not-found' };

    const before = fromRow(row);
    const { status = before.status, ...described } = given(changes);
    // The Status alone judges nothing again: in another zone of the account, days without a time are other moments.
    const read =
      Object.keys(described).length > 0
        ? readOpportunity({ ...before, ...described }, person.timeZone, before)
        : { is: 'right' as const, opportunity: before };
    if (read.is === 'wrong') return read;

    const after = { ...before, ...read.opportunity, status };
    await transaction
      .update(opportunity)
      .set({ ...contentColumns(after), status: after.status, updatedAt: now })
      .where(ownedBy(person, id));
    return { is: 'updated', before, after };
  });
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
  return createOpportunity(database, person, { ...original, ...given(changes) }, now);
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
  database: Database,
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

/** Without what is there but undefined, which would otherwise replace what was saved. */
function given<Changes extends object>(changes: Changes): { [Key in keyof Changes]: Exclude<Changes[Key], undefined> } {
  return Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)) as ReturnType<typeof given<Changes>>;
}

export const fromRow = (row: typeof opportunity.$inferSelect): Opportunity => ({ id: row.id, status: row.status, ...contentOf(row) });

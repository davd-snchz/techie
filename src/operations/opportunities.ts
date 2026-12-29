import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { readOpportunity, type OpportunityContent, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import type { Comparable } from '@/rules/possible-duplicate';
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
  const read = readOpportunity(draft);
  if (read.is === 'wrong') return read;

  const id = randomUUID();
  const kept = { ...columns(read.opportunity), id, userId: person.id, status: 'pending', createdAt: now, updatedAt: now } as const;
  await database.insert(opportunity).values(kept);
  return { is: 'created', id };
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
    const changed = { ...before, ...given(changes) };
    const read = readOpportunity(changed);
    if (read.is === 'wrong') return read;

    const after = { ...before, ...read.opportunity, status: changed.status };
    await transaction
      .update(opportunity)
      .set({ ...columns(after), status: after.status, updatedAt: now })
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

function columns({ title, applicationWindow, event, link, category, mode, place, description }: OpportunityContent) {
  return {
    title,
    opensOn: applicationWindow?.opens?.date ?? null,
    closesOn: applicationWindow?.closes.date ?? null,
    startsOn: event?.starts.date ?? null,
    endsOn: event?.ends?.date ?? null,
    link,
    category,
    mode,
    place,
    description,
  };
}

function fromRow(row: typeof opportunity.$inferSelect): Opportunity {
  const { id, title, status, opensOn, closesOn, startsOn, endsOn, link, category, mode, place, description } = row;
  const optional = (date: string | null) => (date ? { date } : null);
  return {
    id,
    title,
    status,
    applicationWindow: closesOn ? { opens: optional(opensOn), closes: { date: closesOn } } : null,
    event: startsOn ? { starts: { date: startsOn }, ends: optional(endsOn) } : null,
    link,
    category,
    mode,
    place,
    description,
  };
}

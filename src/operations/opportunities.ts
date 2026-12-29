import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { readOpportunity, type OpportunityContent, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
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

/** An Opportunity of the person. The answer is the same for someone else's as for one that does not exist. */
export async function openOpportunity(database: Database, person: Person, id: string): Promise<Opportunity | null> {
  const [row] = await database
    .select()
    .from(opportunity)
    .where(and(eq(opportunity.id, id), eq(opportunity.userId, person.id)));
  return row ? fromRow(row) : null;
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

import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { hasTime } from '@/rules/exact-date';
import { readOpportunity, type ExactDate, type OpportunityContent, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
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

function columns({ title, applicationWindow, event }: OpportunityContent) {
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
  };
}

function dateColumns(date: ExactDate | null | undefined) {
  if (!date) return { on: null, time: null, timeZone: null };
  return hasTime(date) ? { on: date.date, time: date.time, timeZone: date.timeZone } : { on: date.date, time: null, timeZone: null };
}

function fromRow({ id, title, status, ...row }: typeof opportunity.$inferSelect): Opportunity {
  const closes = fromColumns(row.closesOn, row.closesTime, row.closesTimeZone);
  const starts = fromColumns(row.startsOn, row.startsTime, row.startsTimeZone);
  return {
    id,
    title,
    status,
    applicationWindow: closes && { opens: fromColumns(row.opensOn, row.opensTime, row.opensTimeZone), closes },
    event: starts && { starts, ends: fromColumns(row.endsOn, row.endsTime, row.endsTimeZone) },
  };
}

function fromColumns(date: string | null, time: string | null, timeZone: string | null): ExactDate | null {
  if (!date) return null;
  // Postgres also gives the seconds, which nobody has written.
  return time && timeZone ? { date, time: time.slice(0, 5), timeZone } : { date };
}

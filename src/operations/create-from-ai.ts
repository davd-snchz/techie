import type { Database } from '@/database/client';
import { readOpportunity, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import { insertOpportunity, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type CreatedFromAi = { is: 'created'; opportunity: Opportunity } | { is: 'refused'; problems: Problem[] };

/** Saves in the Timeline of a person what their Connected AI has written. */
export async function createFromAi(
  database: Database,
  person: Person,
  { status = 'pending', ...draft }: OpportunityDraft & { status?: Status | undefined },
  now: Date,
): Promise<CreatedFromAi> {
  const read = readOpportunity(draft, person.timeZone);
  if (read.is === 'wrong') return { is: 'refused', problems: read.problems };
  return { is: 'created', opportunity: await insertOpportunity(database, person, { ...read.opportunity, status }, now) };
}

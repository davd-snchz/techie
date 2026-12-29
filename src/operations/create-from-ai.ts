import type { Database } from '@/database/client';
import { readOpportunity, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import { insertOpportunity, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type CreatedFromAi = { is: 'created'; opportunity: Opportunity } | { is: 'refused'; problems: Problem[] };

/** What an AI has written, and whether it can be saved if nothing is wrong with it. */
export type WrittenByAi = { draft: OpportunityDraft & { status?: Status | undefined }; complete: boolean };

/** Saves in the Timeline of a person what their Connected AI has written, or says all that prevents it. */
export async function createFromAi(
  database: Database,
  person: Person,
  { draft: { status = 'pending', ...draft }, complete }: WrittenByAi,
  now: Date,
): Promise<CreatedFromAi> {
  const read = readOpportunity(draft, person.timeZone);
  if (read.is === 'wrong') return { is: 'refused', problems: read.problems };
  if (!complete) return { is: 'refused', problems: [] };
  return { is: 'created', opportunity: await insertOpportunity(database, person, { ...read.opportunity, status }, now) };
}

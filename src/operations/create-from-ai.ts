import { sql } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { readOpportunity, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import { warningsAbout, type Warning } from '@/rules/warnings';
import { comparableOpportunities, insertOpportunity, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type WrittenByAi = {
  draft: OpportunityDraft & { status?: Status | undefined };
  /** Whether it was understood whole. If not, it is only judged. */
  complete: boolean;
  /** What would otherwise prevent saving, once the AI has been told. */
  allowed: { duplicate: boolean; passed: boolean };
};

export type CreatedFromAi =
  /** `warnings` are about what is odd and was saved. */
  | { is: 'created'; opportunity: Opportunity; warnings: Warning[] }
  /** Nothing was saved. `doubts` are what can be allowed. */
  | { is: 'refused'; problems: Problem[]; doubts: Warning[] };

/**
 * Saves in the Timeline of a person what their Connected AI has written, or says all that prevents it. A possible
 * duplicate and a date that has passed only warn a person, who sees them. An AI may not say them, so they stop it.
 */
export async function createFromAi(
  database: Database,
  person: Person,
  ai: { name: string | null },
  written: WrittenByAi,
  now: Date,
): Promise<CreatedFromAi> {
  const { draft, complete, allowed } = written;
  const { timeZone } = person;
  return database.transaction(async (transaction) => {
    // One at a time for each person, or several at once would not see each other: so two that are the same would be saved.
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`created by the AIs of ${person.id}`}, 0))`);

    const read = readOpportunity(draft, timeZone);
    const others = allowed.duplicate ? [] : await comparableOpportunities(transaction, person);
    const warnings = warningsAbout(draft, { others, now, timeZone });
    const doubts = warnings.filter(({ code }) => code === 'possible-duplicate' || (code === 'date-passed' && !allowed.passed));
    if (read.is === 'wrong') return { is: 'refused', problems: read.problems, doubts };
    if (!complete || doubts.length > 0) return { is: 'refused', problems: [], doubts };

    const content = { ...read.opportunity, status: draft.status ?? 'pending', addedByAi: { name: ai.name, at: now } };
    return { is: 'created', opportunity: await insertOpportunity(transaction, person, content, now), warnings };
  });
}

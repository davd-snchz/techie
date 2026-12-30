import { isDeepStrictEqual } from 'node:util';
import type { Database } from '@/database/client';
import type { Problem } from '@/rules/opportunity';
import { warningsBrought, type Warning } from '@/rules/warnings';
import { doubtsIn, oneAiAtATime, type Allowed } from './create-from-ai';
import { comparableOpportunities, readChange, saveChange, type Changes, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type ChangedByAi = {
  changes: Changes;
  /** Whether it was understood whole. If not, it is only judged. */
  complete: boolean;
  allowed: Allowed;
};

export type UpdatedFromAi =
  /** `warnings` are about what the change has left odd. */
  | { is: 'updated'; before: Opportunity; after: Opportunity; warnings: Warning[] }
  /** Nothing was saved. `doubts` are what can be allowed. */
  | { is: 'refused'; problems: Problem[]; doubts: Warning[] }
  | { is: 'not-found' };

/**
 * Changes an Opportunity of a person as their Connected AI has written, or says all that prevents it. What stops it
 * is what stops `createFromAi`, but only if the change brings it: what was already there never prevents the rest.
 */
export async function updateFromAi(
  database: Database,
  person: Person,
  ai: { name: string | null },
  id: string,
  { changes, complete, allowed }: ChangedByAi,
  now: Date,
): Promise<UpdatedFromAi> {
  const { timeZone } = person;
  return database.transaction(async (transaction) => {
    await oneAiAtATime(transaction, person);
    const change = await readChange(transaction, person, id, changes);
    if (change.is === 'not-found') return change;

    const { before, draft, after } = change;
    const others = allowed.duplicate ? [] : await comparableOpportunities(transaction, person, { except: id });
    const warnings = warningsBrought(before, draft, { others, now, timeZone });
    const doubts = doubtsIn(warnings, allowed);
    if (after.is === 'wrong') return { is: 'refused', problems: after.problems, doubts };
    if (!complete || doubts.length > 0) return { is: 'refused', problems: [], doubts };

    // What leaves everything as it was is not an edit.
    if (isDeepStrictEqual(before, after.opportunity)) return { is: 'updated', before, after: before, warnings };
    const edited = { ...after.opportunity, editedByAi: { name: ai.name, at: now } };
    await saveChange(transaction, person, edited, now);
    return { is: 'updated', before, after: edited, warnings };
  });
}

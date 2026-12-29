import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { readOpportunity, type OpportunityDraft, type Problem, type Status } from '@/rules/opportunity';
import { warningsAbout, type Warning } from '@/rules/warnings';
import type { Transaction } from './email-quota';
import { comparableOpportunities, insertOpportunity, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

const day = 24 * 60 * 60 * 1000;

/** What would otherwise prevent saving, once the AI has been told. */
export type Allowed = { duplicate: boolean; passed: boolean };

/** What an AI has to be told before saving. A duplicate is not even looked for once it is allowed. */
export const doubtsIn = (warnings: Warning[], allowed: Allowed) =>
  warnings.filter(({ code }) => code === 'possible-duplicate' || (code === 'date-passed' && !allowed.passed));

/** What the AIs of a person save waits, or several at once would not see each other: neither to count them nor to compare them. */
export async function oneAiAtATime(transaction: Transaction, person: Person): Promise<void> {
  await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`created by the AIs of ${person.id}`}, 0))`);
}

/** Which AI is asking, and how many Opportunities all those of a person can add in a day. */
export type AskingAi = { ai: { name: string | null }; perDay: number };

export type WrittenByAi = {
  draft: OpportunityDraft & { status?: Status | undefined };
  /** Whether it was understood whole. If not, it is only judged. */
  complete: boolean;
  allowed: Allowed;
};

export type CreatedFromAi =
  /** `warnings` are about what is odd and was saved. */
  | { is: 'created'; opportunity: Opportunity; warnings: Warning[] }
  /** Nothing was saved. `doubts` are what can be allowed. */
  | { is: 'refused'; problems: Problem[]; doubts: Warning[] }
  /** Nothing was saved, and nothing will be until `from`. */
  | { is: 'too-many'; from: Date };

/**
 * Saves in the Timeline of a person what their Connected AI has written, or says all that prevents it. A possible
 * duplicate and a date that has passed only warn a person, who sees them. An AI may not say them, so they stop it.
 */
export async function createFromAi(
  database: Database,
  person: Person,
  { ai, perDay }: AskingAi,
  written: WrittenByAi,
  now: Date,
): Promise<CreatedFromAi> {
  const { draft, complete, allowed } = written;
  const { timeZone } = person;
  return database.transaction(async (transaction) => {
    await oneAiAtATime(transaction, person);

    const [first] = await transaction
      .select({ at: opportunity.addedByAiAt })
      .from(opportunity)
      .where(and(eq(opportunity.userId, person.id), isNotNull(opportunity.addedByAiAt)))
      .orderBy(desc(opportunity.addedByAiAt))
      .offset(perDay - 1)
      .limit(1);
    const from = first && new Date(first.at!.getTime() + day);
    if (from && from > now) return { is: 'too-many', from };

    const read = readOpportunity(draft, timeZone);
    const others = allowed.duplicate ? [] : await comparableOpportunities(transaction, person);
    const warnings = warningsAbout(draft, { others, now, timeZone });
    const doubts = doubtsIn(warnings, allowed);
    if (read.is === 'wrong') return { is: 'refused', problems: read.problems, doubts };
    if (!complete || doubts.length > 0) return { is: 'refused', problems: [], doubts };

    const content = { ...read.opportunity, status: draft.status ?? 'pending', addedByAi: { name: ai.name, at: now } };
    return { is: 'created', opportunity: await insertOpportunity(transaction, person, content, now), warnings };
  });
}

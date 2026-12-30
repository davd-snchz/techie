import { severalLines } from './opportunity.ts';

/** Why a Post should not be in the Feed. */
export const reasons = ['spam', 'misleading', 'offensive', 'other'] as const;
export type Reason = (typeof reasons)[number];

/** How long what is written beside a reason can be. */
export const longestWords = 500;

/** What a form says, which can be anything. */
export type ReasonDraft = { reason: unknown; words: unknown };

export type ReasonProblem = 'reason-missing' | 'words-missing' | 'words-too-long';

export type ReadReason = { is: 'read'; reason: Reason; words: string | null } | { is: 'wrong'; problem: ReasonProblem };

/** Reads why a person reports a Post. What they write beside it is optional. */
export function readReport({ reason, words }: ReasonDraft): ReadReason {
  const chosen = reasons.find((one) => one === reason);
  if (!chosen) return { is: 'wrong', problem: 'reason-missing' };
  const written = typeof words === 'string' ? severalLines(words) : null;
  if (written && Array.from(written).length > longestWords) return { is: 'wrong', problem: 'words-too-long' };
  return { is: 'read', reason: chosen, words: written };
}

/** Reads why the Administrator deletes a Post, which its author will be told. "Other" alone would tell them nothing. */
export function readRemoval(draft: ReasonDraft): ReadReason {
  const read = readReport(draft);
  return read.is === 'read' && read.reason === 'other' && !read.words ? { is: 'wrong', problem: 'words-missing' } : read;
}

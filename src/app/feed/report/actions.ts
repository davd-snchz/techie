'use server';

import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { reportPost } from '@/operations/reports';
import type { ReasonProblem } from '@/rules/report';
import { personOrSignIn } from '../../person';
import { reportLimits } from '../limits';

export type ReportAnswer =
  | { is: 'reported' }
  | { is: 'wrong'; problem: ReasonProblem }
  | { is: 'too-many'; atMost: number }
  | { is: 'blocked' }
  /** Its page says why: it no longer exists, it is hidden, or the person had already reported it. */
  | { is: 'not-reportable' };

/** Reports a Post, or says what prevents it. Anyone can call it, with anything. */
export async function sendReport(id: string, seenEdits: number, form: FormData): Promise<ReportAnswer> {
  const draft = { reason: form.get('reason'), words: form.get('words'), seenEdits };
  const limits = reportLimits();
  const sent = await reportPost(appDatabase(), await personOrSignIn(), String(id), draft, now(), limits);
  switch (sent.is) {
    case 'reported':
    case 'wrong':
    case 'blocked':
      return sent;
    case 'too-many':
      return { is: 'too-many', atMost: limits.reportsPerDay };
    default:
      return { is: 'not-reportable' };
  }
}

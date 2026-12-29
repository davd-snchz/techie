'use server';

import { redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { createOpportunity } from '@/operations/opportunities';
import type { Problem } from '@/rules/opportunity';
import { personOrSignIn } from '../../person';
import { draftIn } from './draft';

/** Saves the Opportunity and opens it, or says what prevents it. */
export async function addOpportunity(form: FormData): Promise<Problem[]> {
  const created = await createOpportunity(appDatabase(), await personOrSignIn(), draftIn(form), now());
  if (created.is === 'wrong') return created.problems;
  redirect(`/opportunities/${created.id}`);
}

'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { createOpportunity, duplicateOpportunity, updateOpportunity } from '@/operations/opportunities';
import type { Problem } from '@/rules/opportunity';
import { personOrSignIn } from '../../person';
import { draftIn } from './draft';

/** Saves the Opportunity and opens it, or says what prevents it. */
export async function addOpportunity(form: FormData): Promise<Problem[]> {
  const created = await createOpportunity(appDatabase(), await personOrSignIn(), draftIn(form), now());
  if (created.is === 'wrong') return created.problems;
  redirect(`/opportunities/${created.id}`);
}

/** Saves what the form of an Opportunity says and opens it, or says what prevents it. */
export async function editOpportunity(id: string, form: FormData): Promise<Problem[]> {
  const updated = await updateOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (updated.is === 'not-found') notFound();
  if (updated.is === 'wrong') return updated.problems;
  revalidatePath('/', 'layout');
  redirect(`/opportunities/${id}`);
}

/** Saves a copy of an Opportunity, with what its form says, and opens the copy. */
export async function addDuplicate(id: string, form: FormData): Promise<Problem[]> {
  const created = await duplicateOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (created.is === 'not-found') notFound();
  if (created.is === 'wrong') return created.problems;
  redirect(`/opportunities/${created.id}`);
}

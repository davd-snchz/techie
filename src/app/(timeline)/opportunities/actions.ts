'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { createOpportunity, deleteOpportunity, duplicateOpportunity, updateOpportunity } from '@/operations/opportunities';
import { isStatus, type Status } from '@/rules/opportunity';
import { personOrSignIn } from '../../person';
import { over } from '../../view';
import { viewAsked } from '../../view-asked';
import { draftIn } from './draft';
import type { Refused } from './opportunity-form';

/** Saves the Opportunity and opens it, or says what prevents it. */
export async function addOpportunity(form: FormData): Promise<Refused> {
  const created = await createOpportunity(appDatabase(), await personOrSignIn(), draftIn(form), now());
  if (created.is === 'wrong') return created;
  // The view under the layer stays as it was drawn until it is told to change.
  revalidatePath('/', 'layout');
  redirect(over(await viewAsked(), `/opportunities/${created.id}`));
}

/** Saves what the form of an Opportunity says and opens it, or says what prevents it. */
export async function editOpportunity(id: string, form: FormData): Promise<Refused> {
  const updated = await updateOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (updated.is === 'not-found') notFound();
  if (updated.is === 'wrong') return updated;
  revalidatePath('/', 'layout');
  redirect(over(await viewAsked(), `/opportunities/${id}`));
}

/** Saves a copy of an Opportunity, with what its form says, and opens the copy. */
export async function addDuplicate(id: string, form: FormData): Promise<Refused> {
  const created = await duplicateOpportunity(appDatabase(), await personOrSignIn(), id, draftIn(form), now());
  if (created.is === 'not-found') notFound();
  if (created.is === 'wrong') return created;
  revalidatePath('/', 'layout');
  redirect(over(await viewAsked(), `/opportunities/${created.id}`));
}

/** Changes the Status of an Opportunity, and says which one it had. */
export async function changeStatus(form: FormData): Promise<{ id: string; status: Status; previous: Status } | null> {
  const [id, status] = [String(form.get('id')), form.get('status')];
  if (!isStatus(status)) return null;
  const updated = await updateOpportunity(appDatabase(), await personOrSignIn(), id, { status }, now());
  // If it no longer exists, drawing its page again says so.
  revalidatePath('/', 'layout');
  return updated.is === 'updated' ? { id, status, previous: updated.before.status } : null;
}

/** Deletes an Opportunity for good, once the person has said yes. */
export async function removeOpportunity(form: FormData): Promise<void> {
  await deleteOpportunity(appDatabase(), await personOrSignIn(), String(form.get('id')));
  revalidatePath('/', 'layout');
  redirect(await viewAsked());
}

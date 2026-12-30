'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { blockAuthor, dismissReports, takeDownPost, unblockAccount } from '@/operations/administrator';
import { currentPerson } from '../person';
import { reportsPath, type Answer } from './path';

/** Leaves a Post as it is, and the Reports that the Administrator saw answered. */
export async function dismiss(form: FormData): Promise<void> {
  const reports = form.getAll('report').map(Number).filter(Number.isInteger);
  leadOn(await dismissReports(appDatabase(), await administrator(), { ...seenIn(form), reports }), 'dismissed');
}

/** Deletes a Post for good, once the Administrator has said yes and why. */
export async function takeDown(form: FormData): Promise<void> {
  const given = { ...seenIn(form), reason: form.get('reason'), words: form.get('words') };
  const taken = await takeDownPost(appDatabase(), await administrator(), given, now());
  // The form asks for what is missing before it leaves.
  if (taken.is === 'wrong') throw new Error(`The reason cannot be told: ${taken.problem}`);
  leadOn(taken.is, 'deleted');
}

/** Blocks the account of who published a Post. */
export async function block(form: FormData): Promise<void> {
  leadOn(await blockAuthor(appDatabase(), await administrator(), seenIn(form), now()), 'blocked');
}

export async function unblock(form: FormData): Promise<void> {
  const undone = await unblockAccount(appDatabase(), await administrator(), String(form.get('account')));
  leadOn(undone === 'gone' ? 'accountGone' : undone, 'unblocked');
}

/** Whoever asks. The operations look at whether they are the Administrator; without a session there is nothing here either. */
async function administrator() {
  return (await currentPerson()) ?? notFound();
}

const seenIn = (form: FormData) => ({ postId: String(form.get('id')), seenEdits: Number(form.get('seenEdits')) });

/** Back to the list, which says what was done, or why nothing was. */
function leadOn(decided: 'done' | 'not-found' | Answer, done: Answer): never {
  if (decided === 'not-found') notFound();
  revalidatePath('/', 'layout');
  redirect(`${reportsPath}?${new URLSearchParams({ answer: decided === 'done' ? done : decided })}`);
}

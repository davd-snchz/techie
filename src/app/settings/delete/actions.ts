'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { deleteAccount } from '@/operations/personal-data';
import { signOut } from '@/operations/sign-in';
import { forgetAll, keepSession } from '../../sign-in/cookies';
import { step } from '../../sign-in/steps';

const path = '/settings/delete';

export async function deleteForGood(form: FormData): Promise<void> {
  const result = await deleteAccount(appAuth(), await headers(), String(form.get('account')));
  // The page says what is missing: another sign-in, or a look at which account it is now.
  if (result.is !== 'deleted') redirect(path);

  await keepSession(result.cookies);
  await forgetAll();
  redirect(`${path}/done`);
}

/** Signing in needs the session closed. Afterwards the person is back here. */
export async function signInAgain(): Promise<void> {
  await keepSession(await signOut(appAuth(), await headers()));
  redirect(step('email', path));
}

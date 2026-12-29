'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { connectPath } from '@/auth/connected-ais';
import { now } from '@/clock';
import { answerConnection, askedConnection } from '@/operations/connections';
import { signOut } from '@/operations/sign-in';
import { keepSession } from '../sign-in/cookies';
import { step } from '../sign-in/steps';

export async function answer(form: FormData): Promise<void> {
  const query = String(form.get('query'));
  const result = await answerConnection(appAuth(), {
    query: new URLSearchParams(query),
    // Anything else is a no.
    accept: form.get('answer') === 'connect',
    confirmed: String(form.get('account')),
    headers: await headers(),
    now: now(),
  });
  // The page says what happens: it asks for another sign-in, asks about the account it is now, or says that it is over.
  if (result.is !== 'answered') redirect(`${connectPath}?${query}`);

  await keepSession(result.cookies);
  redirect(result.address);
}

/** Signing in needs the session closed. Afterwards the person is asked the same. */
export async function signInAgain(form: FormData): Promise<void> {
  const query = String(form.get('query'));
  const asked = await askedConnection(appAuth(), await headers(), new URLSearchParams(query));
  // There is nothing to come back to, or no need any more: the page says so.
  if (asked.is !== 'asked' || asked.recent) redirect(`${connectPath}?${query}`);

  await keepSession(await signOut(appAuth(), await headers()));
  redirect(step('email', asked.next));
}

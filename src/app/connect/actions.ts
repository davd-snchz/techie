'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { connectPath } from '@/auth/connected-ais';
import { now } from '@/clock';
import { answerConnection } from '@/operations/connections';
import { keepSession } from '../sign-in/cookies';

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
  // The page says what happens: it asks again with the account it is now, or says that it is over.
  if (result.is === 'not-asked') redirect(`${connectPath}?${query}`);

  await keepSession(result.cookies);
  redirect(result.address);
}

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { appAuth } from '@/auth/app';
import { personAsking, type Person } from '@/operations/sign-in';
import { signInPath } from '@/rules/return-path';
import { addressHeader } from './address-header';

/** Who is looking at this page, or nobody. */
export const currentPerson = cache(async (): Promise<Person | null> => {
  // First, because it tells `next build`, which has no secret, that the page cannot be drawn yet.
  const asked = await headers();
  return personAsking(appAuth(), asked);
});

/** For a private page: who is looking at it. Without a session it leads to sign-in, and then back. */
export async function personOrSignIn(): Promise<Person> {
  const person = await currentPerson();
  if (person) return person;
  const address = (await headers()).get(addressHeader) ?? '/';
  redirect(`${signInPath}?${new URLSearchParams({ next: address })}`);
}

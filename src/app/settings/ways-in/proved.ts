import { headers } from 'next/headers';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { hasProved, type Purpose } from '@/operations/proof';
import { read } from '../../sign-in/cookies';

/** Whether the person has just proved who they are in this browser, to make this change. */
export async function provedHere(purpose: Purpose): Promise<boolean> {
  const [proof, browser] = [await read('proof'), await read('browser')];
  if (!proof || !browser) return false;
  return hasProved(appAuth(), { purpose, proof, browser, headers: await headers(), now: now() });
}

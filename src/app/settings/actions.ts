'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { changePublicName, changeSettings, declineTimeZone, type ChosenSettings } from '@/operations/settings';
import { step } from '../sign-in/steps';

export type NameAnswer = { is: 'saved' } | { is: 'length' | 'taken'; publicName: string };

export async function savePublicName(_: NameAnswer | null, form: FormData): Promise<NameAnswer> {
  const publicName = String(form.get('publicName') ?? '');
  const result = await changePublicName(appAuth(), await headers(), publicName, now());
  if (result === 'length' || result === 'taken') return { is: result, publicName };
  drawAgain(result);
  return { is: 'saved' };
}

export async function chooseDayOrNight(form: FormData): Promise<void> {
  await change({ dayOrNight: form.get('dayOrNight') });
}

export async function chooseTimeZone(form: FormData): Promise<void> {
  await change({ timeZone: form.get('timeZone') });
}

export async function saveTimeZone(_: 'saved' | null, form: FormData): Promise<'saved' | null> {
  return (await change({ timeZone: form.get('timeZone') })) === 'changed' ? 'saved' : null;
}

export async function keepTimeZone(form: FormData): Promise<void> {
  drawAgain(await declineTimeZone(appAuth(), await headers(), form.get('declined'), now()));
}

async function change(chosen: ChosenSettings) {
  const result = await changeSettings(appAuth(), await headers(), chosen, now());
  drawAgain(result);
  return result;
}

/** Settings show in every page. If the session ended meanwhile, it leads to sign-in and back. */
function drawAgain(result: 'changed' | 'not-valid' | 'signed-out'): void {
  if (result === 'signed-out') redirect(step('email', '/settings'));
  revalidatePath('/', 'layout');
}

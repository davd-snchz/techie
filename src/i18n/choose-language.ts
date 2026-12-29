'use server';

import { cookies, headers } from 'next/headers';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { changeSettings } from '@/operations/settings';
import { isLanguage } from '@/rules/language';
import { languageCookie } from './cookie';

const aYear = 60 * 60 * 24 * 365;

/** Remembers the chosen language: in the account if there is one, and in the browser for when nobody is signed in. */
export async function chooseLanguage(form: FormData): Promise<void> {
  const language = form.get('language');
  if (!isLanguage(language)) return;
  await changeSettings(appAuth(), await headers(), { language }, now());
  (await cookies()).set(languageCookie, language, { maxAge: aYear, httpOnly: true, sameSite: 'lax' });
}

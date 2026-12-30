'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { changeSettings } from '@/operations/settings';
import { addressHeader } from '@/app/address-header';
import { isLanguage, landingPath, languageOfLanding } from '@/rules/language';
import { languageCookie } from './cookie';

const aYear = 60 * 60 * 24 * 365;

/**
 * Remembers the chosen language: in the account if there is one, and in the browser for when nobody is signed in. The
 * landing has another address in each one.
 */
export async function chooseLanguage(form: FormData): Promise<void> {
  const language = form.get('language');
  if (!isLanguage(language)) return;
  const asked = await headers();
  await changeSettings(appAuth(), asked, { language }, now());
  (await cookies()).set(languageCookie, language, { maxAge: aYear, httpOnly: true, sameSite: 'lax' });
  if (languageOfLanding(asked.get(addressHeader) ?? '')) redirect(landingPath(language));
}

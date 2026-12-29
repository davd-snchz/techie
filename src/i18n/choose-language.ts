'use server';

import { cookies } from 'next/headers';
import { isLanguage } from '@/rules/language';
import { languageCookie } from './cookie';

const aYear = 60 * 60 * 24 * 365;

/** Remembers in the browser the language the visitor chose. */
export async function chooseLanguage(form: FormData): Promise<void> {
  const language = form.get('language');
  if (!isLanguage(language)) return;
  (await cookies()).set(languageCookie, language, { maxAge: aYear, httpOnly: true, sameSite: 'lax' });
}

import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { currentPerson } from '@/app/person';
import { addressHeader } from '@/app/address-header';
import { languageOfLanding, preferredLanguage } from '@/rules/language';
import { keptLanguage } from './cookie';

/** The language of the account or, without one, that of the landing they are at, the one they chose, that of the landing they opened before or the one their browser asks for. */
export default getRequestConfig(async () => {
  const asked = await headers();
  const kept = await cookies();
  const locale =
    (await currentPerson())?.language ??
    languageOfLanding(asked.get(addressHeader) ?? '') ??
    keptLanguage((name) => kept.get(name)?.value) ??
    preferredLanguage(asked.get('accept-language') ?? '');

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

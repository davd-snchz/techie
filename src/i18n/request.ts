import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { currentPerson } from '@/app/person';
import { addressHeader } from '@/app/address-header';
import { isLanguage, languageOfLanding, preferredLanguage } from '@/rules/language';
import { languageCookie } from './cookie';

/** The language of the account or, without one, that of the landing they are at, the one they chose or the one their browser asks for. */
export default getRequestConfig(async () => {
  const asked = await headers();
  const chosen =
    (await currentPerson())?.language ?? languageOfLanding(asked.get(addressHeader) ?? '') ?? (await cookies()).get(languageCookie)?.value;
  const locale = isLanguage(chosen) ? chosen : preferredLanguage(asked.get('accept-language') ?? '');

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

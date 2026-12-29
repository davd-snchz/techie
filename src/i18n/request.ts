import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { currentPerson } from '@/app/person';
import { isLanguage, preferredLanguage } from '@/rules/language';
import { languageCookie } from './cookie';

/** The language of the account or, without one, the one the visitor chose or their browser asks for. */
export default getRequestConfig(async () => {
  const chosen = (await currentPerson())?.language ?? (await cookies()).get(languageCookie)?.value;
  const locale = isLanguage(chosen) ? chosen : preferredLanguage((await headers()).get('accept-language') ?? '');

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

import { isLanguage, type Language } from '@/rules/language';

/** The language that someone chose with the switch. */
export const languageCookie = 'language';
/** The one of the landing that they opened, until the browser closes. It only counts for whoever never chose. */
export const readingCookie = 'reading';

/** Which language a browser goes on in, or nothing if it neither chose one nor opened the landing in another. */
export const keptLanguage = (valueOf: (cookie: string) => string | undefined): Language | undefined =>
  [languageCookie, readingCookie].map(valueOf).find(isLanguage);

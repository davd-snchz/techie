'use client';

import { useLocale, useTranslations } from 'next-intl';
import { calendarDay, dayInWords } from '@/rules/day';
import { useBrowserTimeZone } from './browser-time-zone';

/** Which day it is, in the time zone of the account or, without one, in that of the browser, which the server does not know. */
export function Today({ now, accountTimeZone }: { now: string; accountTimeZone: string | undefined }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const browserTimeZone = useBrowserTimeZone();
  const timeZone = accountTimeZone ?? browserTimeZone;

  if (!timeZone) return null;
  return t('today', { day: dayInWords(calendarDay(new Date(now), timeZone), language) });
}

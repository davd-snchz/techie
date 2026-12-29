'use client';

import { useLocale, useTranslations } from 'next-intl';
import { calendarDay, dayInWords } from '@/rules/day';
import { useBrowserTimeZone } from './browser-time-zone';

/** Which day it is for the visitor. The server gives the moment, and only the browser knows the time zone. */
export function Today({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const timeZone = useBrowserTimeZone();

  if (!timeZone) return null;
  return t('today', { day: dayInWords(calendarDay(new Date(now), timeZone), language) });
}

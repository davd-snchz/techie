'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { calendarDay, dayInWords } from '@/rules/day';

/** Which day it is for the visitor. The server gives the moment, and only the browser knows the time zone. */
export function Today({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const timeZone = useSyncExternalStore(neverChanges, browserTimeZone, () => null);

  if (!timeZone) return null;
  return t('today', { day: dayInWords(calendarDay(new Date(now), timeZone), language) });
}

const neverChanges = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

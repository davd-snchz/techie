'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { branchesOf } from '@/rules/branches';
import { calendarDay, dayInWords } from '@/rules/day';
import { exampleOpportunities, type ExampleOpportunity } from '@/rules/example';
import { inOrder } from '@/rules/who-speaks-first';
import { PhoneTimeline } from '../(timeline)/phone-timeline';
import { ByScreen } from '../(timeline)/timeline';
import { WideTimeline } from '../(timeline)/wide-timeline';
import { useBrowserTimeZone } from '../browser-time-zone';
import styles from './example-timeline.module.css';

/** Where it is taken to be until the browser says its zone. Only the dates may change then, by a day. */
const untilKnown = 'Europe/Madrid';

/** A phone shows only the first ones, so that the page goes on soon. */
const onAPhone = 3;

/** The real Timeline with invented Opportunities, to be touched. It neither keeps nor reads what a person chose for theirs. */
export function ExampleTimeline({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const timeZone = useBrowserTimeZone() ?? untilKnown;

  const limbs = useMemo(() => {
    const moment = new Date(now);
    /** The course is online. */
    const placeOf = (id: ExampleOpportunity['id']) => (id === 'course' ? null : t(`examples.${id}.place`));
    return inOrder(exampleOpportunities(moment, timeZone), moment, timeZone).map((ahead) => {
      const { id, status, category, mode } = ahead.opportunity;
      return {
        ...ahead,
        branches: branchesOf(ahead, moment, timeZone),
        opportunity: { id, title: t(`examples.${id}.title`), status, category, mode, place: placeOf(id), link: null, invented: true as const },
      };
    });
  }, [now, timeZone, t]);

  const today = calendarDay(new Date(now), timeZone);
  const view = {
    today,
    todayInWords: t('today', { day: dayInWords(today, language) }),
    hasPassed: false,
    choice: <p className={styles.note}>{t('example')}</p>,
    none: null,
  };
  return (
    <section aria-label={t('example')}>
      <ByScreen phone={<PhoneTimeline {...view} limbs={limbs.slice(0, onAPhone)} />} wide={<WideTimeline {...view} limbs={limbs} everyone={limbs} />} />
    </section>
  );
}

'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { branchesOf } from '@/rules/branches';
import { calendarDay, dayInWords } from '@/rules/day';
import { PhoneTimeline } from '../(timeline)/phone-timeline';
import { ByScreen } from '../(timeline)/timeline';
import { WideTimeline } from '../(timeline)/wide-timeline';
import styles from './example-timeline.module.css';
import { useExample } from './use-example';

/** A phone shows only the first ones, so that the page goes on soon. */
const onAPhone = 3;

/** The real Timeline with invented Opportunities, to be touched. It neither keeps nor reads what a person chose for theirs. */
export function ExampleTimeline({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const example = useExample(now);
  const limbs = useMemo(() => example.ahead.map((ahead) => ({ ...ahead, branches: branchesOf(ahead, example.now, example.timeZone) })), [example]);

  const today = calendarDay(example.now, example.timeZone);
  const note = <p className={styles.note}>{t('example')}</p>;
  const view = {
    today,
    todayInWords: t('today', { day: dayInWords(today, language) }),
    hasPassed: false,
    none: null,
  };
  return (
    <section aria-label={t('example')}>
      <ByScreen
        phone={
          <>
            {/* Under the block it would be out of sight. */}
            {note}
            <PhoneTimeline {...view} choice={null} limbs={limbs.slice(0, onAPhone)} />
          </>
        }
        wide={<WideTimeline {...view} choice={note} limbs={limbs} everyone={limbs} inPage />}
      />
    </section>
  );
}

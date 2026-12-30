'use client';

import { useTranslations } from 'next-intl';
import type { Limb } from '@/rules/branches';
import { amounts } from '@/rules/kept-options';
import { chosenOnes, filters, type TimelineOptions } from '@/rules/timeline-options';
import { Choice } from '../ui/choice';
import { usePhone } from './opportunities/use-phone';
import type { Shown } from './opportunity-words';
import { PhoneTimeline } from './phone-timeline';
import styles from './timeline.module.css';
import { useTimelineOptions } from './use-timeline-options';
import { WideTimeline } from './wide-timeline';

export type ViewProps = {
  limbs: Limb<Shown>[];
  today: string;
  todayInWords: React.ReactNode;
  /** Whether there is something in the list of what has passed. */
  hasPassed: boolean;
  /** What there is to choose. */
  choice: React.ReactNode;
  /** What to say when the filter leaves nothing. */
  none: React.ReactNode;
};

type Props = Pick<ViewProps, 'limbs' | 'today' | 'todayInWords' | 'hasPassed'> & {
  /** The options of the last time, as the browser keeps them. */
  optionsKept: string | undefined;
};

/** A person's own Opportunities, in the view that suits their screen. */
export function Timeline({ limbs, today, todayInWords, hasPassed, optionsKept }: Props) {
  const t = useTranslations('Timeline');
  const [options, choose] = useTimelineOptions(optionsKept);
  const { filter, amount } = options;
  const filterChoice = (
    <Choice
      label={t('show')}
      name="filter"
      options={filters.map((value) => ({ value, words: t(`filters.${value}`) }))}
      current={filter}
      action={(form) => choose({ filter: form.get('filter') as TimelineOptions['filter'] })}
    />
  );
  const amountChoice = (
    <Choice
      label={t('howMany')}
      name="amount"
      options={amounts.map((value) => ({ value, words: value === 'all' ? t('filters.all') : t('next', { howMany: value }) }))}
      current={amount}
      action={(form) => choose({ amount: form.get('amount') as TimelineOptions['amount'] })}
    />
  );
  const view = { today, todayInWords, hasPassed, none: filter !== 'all' && t(`none.${filter}`) };
  return (
    <ByScreen
      phone={<PhoneTimeline {...view} limbs={chosenOnes(limbs, { filter, amount: 'all' })} choice={filterChoice} />}
      wide={
        <WideTimeline
          {...view}
          limbs={chosenOnes(limbs, options)}
          everyone={limbs}
          choice={
            <>
              {filterChoice}
              {amountChoice}
            </>
          }
        />
      }
    />
  );
}

/**
 * The view that suits the screen. The server cannot know which one, so it sends both and the styles hide one, which
 * goes away as soon as the page answers. That way nothing jumps.
 */
export function ByScreen({ phone, wide }: { phone: React.ReactNode; wide: React.ReactNode }) {
  const isPhone = usePhone();
  return (
    <>
      {isPhone !== false && <div className={styles.phone}>{phone}</div>}
      {isPhone !== true && <div className={styles.wide}>{wide}</div>}
    </>
  );
}

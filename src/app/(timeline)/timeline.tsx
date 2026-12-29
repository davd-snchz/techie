'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Limb } from '@/rules/branches';
import { Choice } from '../ui/choice';
import { usePhone } from './opportunities/use-phone';
import type { Shown } from './opportunity-words';
import { PhoneTimeline } from './phone-timeline';
import styles from './timeline.module.css';
import { WideTimeline } from './wide-timeline';

const filters = ['all', 'pending', 'applied'] as const;
type Filter = (typeof filters)[number];

export type ViewProps = {
  limbs: Limb<Shown>[];
  today: string;
  todayInWords: React.ReactNode;
  /** Whether there is something in the list of what has passed. */
  hasPassed: boolean;
  /** The filter. */
  choice: React.ReactNode;
  /** What to say when the filter leaves nothing. */
  none: React.ReactNode;
};

/**
 * A person's own Opportunities, in the view that suits their screen. The server cannot know which one, so it sends
 * both and the styles hide one, which goes away as soon as the page answers. That way nothing jumps.
 */
export function Timeline({ limbs, today, todayInWords, hasPassed }: Omit<ViewProps, 'choice' | 'none'>) {
  const t = useTranslations('Timeline');
  const phone = usePhone();
  const [filter, setFilter] = useState<Filter>('all');
  const view = {
    limbs: limbs.filter(({ opportunity }) => filter === 'all' || opportunity.status === filter),
    today,
    todayInWords,
    hasPassed,
    choice: (
      <Choice
        label={t('show')}
        name="filter"
        options={filters.map((value) => ({ value, words: t(`filters.${value}`) }))}
        current={filter}
        action={(form) => setFilter(form.get('filter') as Filter)}
      />
    ),
    none: filter !== 'all' && t(`none.${filter}`),
  };
  return (
    <>
      {phone !== false && (
        <div className={styles.phone}>
          <PhoneTimeline {...view} />
        </div>
      )}
      {phone !== true && (
        <div className={styles.wide}>
          <WideTimeline {...view} everyone={limbs} />
        </div>
      )}
    </>
  );
}

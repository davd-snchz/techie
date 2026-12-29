'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Limb } from '@/rules/branches';
import { Choice } from '../ui/choice';
import type { Shown } from './opportunity-words';
import { PhoneTimeline } from './phone-timeline';

const filters = ['all', 'pending', 'applied'] as const;
type Filter = (typeof filters)[number];

export type ViewProps = {
  limbs: Limb<Shown>[];
  today: string;
  todayInWords: React.ReactNode;
  /** The filter. */
  choice: React.ReactNode;
  /** What to say when the filter leaves nothing. */
  none: React.ReactNode;
};

export function Timeline({ limbs, today, todayInWords }: Pick<ViewProps, 'limbs' | 'today' | 'todayInWords'>) {
  const t = useTranslations('Timeline');
  const [filter, setFilter] = useState<Filter>('all');
  const view = {
    limbs: limbs.filter(({ opportunity }) => filter === 'all' || opportunity.status === filter),
    today,
    todayInWords,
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
  return <PhoneTimeline {...view} />;
}

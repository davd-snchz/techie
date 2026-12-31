'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState } from 'react';
import type { Branch } from '@/rules/branches';
import { plant, rulerOf, scales, type Scale } from '@/rules/spikes';
import { Choice } from '../ui/choice';
import { exactDate, TimeLeft } from '../ui/time-left';
import { useEscape } from '../ui/use-escape';
import { Applied, Facts, Title, useDetails, Ways, type Shown } from './opportunity-words';
import { PassedLink } from './passed/link';
import { SpikeLine } from './spike-line';
import type { ViewProps } from './timeline';
import { useStillSight } from './use-still-sight';
import { useWheel } from './use-wheel';
import styles from './wide-timeline.module.css';

type Props = ViewProps & {
  /** With the ones that the options leave out. */
  everyone: ViewProps['limbs'];
  /** Whether it is one part of a longer page, which the wheel then always moves. */
  inPage?: boolean;
};

/** The Timeline of a wide screen: quiet spikes on a line that runs through time, and a panel about one of them. */
export function WideTimeline({ limbs, everyone, today, hasPassed, choice, none, inPage = false }: Props) {
  const t = useTranslations('Timeline');
  const scroller = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<Scale>('weeks');
  /** The `id` of the only one that is selected, however it was, or none. */
  const [selectedId, select] = useState<string | null>(null);

  const ruler = useMemo(() => rulerOf(scale, everyone), [scale, everyone]);
  const spikes = useMemo(() => plant(limbs, ruler), [limbs, ruler]);
  const allSpikes = useMemo(() => plant(everyone, ruler), [everyone, ruler]);
  const selected = spikes.find(({ opportunity }) => opportunity.id === selectedId);
  const spoken = selected ?? spikes[0];
  // The one that the options leave out, or that is no longer there, does not come back selected.
  if (selectedId && !selected) select(null);

  const keepSight = useStillSight(scroller, spikes, ruler, selected);
  useWheel(scroller, inPage);
  const openDetails = useDetails();

  useEscape(() => select(null));

  return (
    <div className={styles.view}>
      {spoken ? <Panel opportunity={spoken.opportunity} branch={spoken.branch} /> : <p className={`${styles.panel} ${styles.none}`}>{none}</p>}
      <div className={styles.options}>
        {choice}
        <Choice
          label={t('scale')}
          name="scale"
          options={scales.map((value) => ({ value, words: t(`scales.${value}`) }))}
          current={scale}
          action={(form) => {
            const chosen = form.get('scale') as Scale;
            if (chosen === scale) return;
            keepSight();
            setScale(chosen);
          }}
        />
        {hasPassed && <PassedLink />}
      </div>
      <SpikeLine
        scroller={scroller}
        spikes={spikes}
        everyone={allSpikes}
        spoken={spoken}
        selected={selected}
        today={today}
        ruler={ruler}
        select={select}
        open={openDetails}
      />
    </div>
  );
}

/** What there is to say about one Opportunity. It is always as big, whatever it says. */
function Panel({ opportunity, branch: { date } }: { opportunity: Shown; branch: Branch }) {
  const language = useLocale();
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.count}>
        <TimeLeft standing={{ is: 'ahead', next: date }} />
      </div>
      <div className={styles.words}>
        <h2 id={id} className={opportunity.title.length > 60 ? styles.long : ''}>
          <Applied status={opportunity.status} />
          <Title of={opportunity} />
        </h2>
        <p className={styles.date}>{exactDate(date, language)}</p>
        <Facts opportunity={opportunity} inOneLine />
      </div>
      <Ways to={opportunity} main />
    </section>
  );
}

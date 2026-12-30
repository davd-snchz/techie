'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Branch } from '@/rules/branches';
import { plant, rulerOf, scales, type Scale } from '@/rules/spikes';
import { Choice } from '../ui/choice';
import { exactDate, TimeLeft } from '../ui/time-left';
import { Applied, Facts, Ways, type Shown } from './opportunity-words';
import { PassedLink } from './passed/link';
import { SpikeLine } from './spike-line';
import type { ViewProps } from './timeline';
import { useStillSight } from './use-still-sight';
import styles from './wide-timeline.module.css';

type Props = ViewProps & {
  /** With the ones that the options leave out. */
  everyone: ViewProps['limbs'];
};

/** The Timeline of a wide screen: quiet spikes on a line that runs through time, and a panel about one of them. */
export function WideTimeline({ limbs, everyone, today, hasPassed, choice, none }: Props) {
  const t = useTranslations('Timeline');
  const scroller = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<Scale>('weeks');
  const [pointed, setPointed] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const ruler = useMemo(() => rulerOf(scale, everyone), [scale, everyone]);
  const spikes = useMemo(() => plant(limbs, ruler), [limbs, ruler]);
  const allSpikes = useMemo(() => plant(everyone, ruler), [everyone, ruler]);
  const find = (id: string | null) => spikes.find(({ opportunity }) => opportunity.id === id);
  const spoken = find(pointed) ?? find(focused) ?? find(selected) ?? spikes[0];

  const keepSight = useStillSight(scroller, spikes, ruler, find(selected));

  useEffect(() => {
    const letGo = (event: KeyboardEvent) => {
      // The Escape that closes a layer is not for what is under it.
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setSelected(null);
    };
    window.addEventListener('keydown', letGo);
    return () => window.removeEventListener('keydown', letGo);
  }, []);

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
        selected={find(selected)}
        today={today}
        ruler={ruler}
        point={setPointed}
        focus={setFocused}
        select={(id) => setSelected(id === selected ? null : id)}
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
          <Link href={`/opportunities/${opportunity.id}`} scroll={false}>
            {opportunity.title}
          </Link>
        </h2>
        <p className={styles.date}>{exactDate(date, language)}</p>
        <Facts opportunity={opportunity} inOneLine />
      </div>
      <Ways to={opportunity} main />
    </section>
  );
}

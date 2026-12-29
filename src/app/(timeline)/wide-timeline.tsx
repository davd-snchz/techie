'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useEffect, useId, useMemo, useState } from 'react';
import type { Branch } from '@/rules/branches';
import { perDay, plant } from '@/rules/spikes';
import { TimeLeft } from '../ui/time-left';
import { Applied, exactDate, Facts, Ways, type Shown } from './opportunity-words';
import { PassedLink } from './passed/link';
import { SpikeLine } from './spike-line';
import type { ViewProps } from './timeline';
import styles from './wide-timeline.module.css';

/** The Timeline of a wide screen: quiet spikes on a line that runs through time, and a panel about one of them. */
export function WideTimeline({ limbs, today, hasPassed, choice, none }: ViewProps) {
  const [pointed, setPointed] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const spikes = useMemo(() => plant(limbs, perDay.weeks), [limbs]);
  const find = (id: string | null) => spikes.find(({ opportunity }) => opportunity.id === id);
  const spoken = find(pointed) ?? find(focused) ?? find(selected) ?? spikes[0];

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
        {hasPassed && <PassedLink />}
      </div>
      <SpikeLine
        spikes={spikes}
        spoken={spoken}
        selected={find(selected)}
        today={today}
        scale={perDay.weeks}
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

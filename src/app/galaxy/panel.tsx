'use client';

import Link from 'next/link';
import { useId, type Ref } from 'react';
import { Applied, Facts, Ways } from '../(timeline)/opportunity-words';
import { TimeLeft } from '../ui/time-left';
import { useOver } from '../use-over';
import styles from './panel.module.css';
import type { Star } from './star';

/** What there is to say about the Opportunity that is selected. It is beside the disc, or under it on a phone. */
export function Panel({ star, ref }: { star: Star; ref: Ref<HTMLElement> }) {
  const over = useOver();
  const id = useId();
  return (
    <section ref={ref} className={styles.panel} aria-labelledby={id}>
      <TimeLeft standing={{ is: 'ahead', next: star.next }} />
      <h2 id={id} className={star.title.length > 60 ? styles.long : ''}>
        <Applied status={star.status} />
        <Link href={over(`/opportunities/${star.id}`)} scroll={false}>
          {star.title}
        </Link>
      </h2>
      <ul className={styles.dates}>
        <li>{star.exact}</li>
        {star.others.map(({ name, count, exact, urgent }) => (
          <li key={name}>
            <span className={urgent ? styles.urgent : ''}>{count}</span> · {exact}
          </li>
        ))}
      </ul>
      <Facts opportunity={star} inOneLine />
      <Ways to={star} main />
    </section>
  );
}

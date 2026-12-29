'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { arms, closer, periods, type Arm, type Period } from '@/rules/galaxy';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import styles from './galaxy.module.css';
import { listenToHands } from './gestures';
import { openSky, type Sky } from './sky';
import type { Star } from './star';

/** In days. Those that fit are written. */
const distances = [1, 3, 7, 14, 30, 90, 180, 365];
const oneStep = 1.5;

const allPeriods = Object.keys(periods) as Period[];

type Props = {
  /** In the order of who speaks first. */
  stars: Star[];
  /** How many Opportunities are ahead, which may be more than the Stars. */
  total: number;
};

/** The Opportunities as Stars around the Black Hole. Without any, only its curves. */
export function Galaxy({ stars, total }: Props) {
  const t = useTranslations('Galaxy');
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky>(null);
  const [days, setDays] = useState(periods.week);
  const isEmpty = stars.length === 0;
  const zoom = (factor: number) => setDays((now) => closer(now, factor));

  useEffect(() => {
    const signs = {
      arms: Object.fromEntries(arms.map((arm) => [arm, t(`arms.${arm}`)])) as Record<Arm, string>,
      distances: distances.map((days) => ({ days, words: t('distance', { days }) })),
    };
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const opened = openSky(canvas.current!, { signs: isEmpty ? null : signs, still: () => lessMotion.matches });
    sky.current = opened;
    return () => opened.close();
  }, [t, isEmpty]);

  useEffect(() => sky.current?.show(stars), [t, stars]);
  useEffect(() => sky.current?.fit(days), [t, isEmpty, days]);
  useEffect(() => (isEmpty ? undefined : listenToHands(canvas.current!, { zoom })), [isEmpty]);

  return (
    <>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      {!isEmpty && (
        <>
          <div className={styles.top}>
            <Choice
              label={t('period')}
              name="period"
              options={allPeriods.map((value) => ({ value, words: t(`periods.${value}`) }))}
              current={allPeriods.find((period) => periods[period] === days) ?? null}
              action={(form) => setDays(periods[form.get('period') as Period])}
            />
            {total > stars.length && (
              <p className={styles.firstOnes}>
                {t('firstOnes', { shown: stars.length, total })} <Link href="/">{t('all')}</Link>
              </p>
            )}
          </div>
          <div className={styles.zoom}>
            <ZoomButton icon="add" name={t('closer')} disabled={days === periods.week} press={() => zoom(oneStep)} />
            <ZoomButton icon="less" name={t('further')} disabled={days === periods.year} press={() => zoom(1 / oneStep)} />
          </div>
        </>
      )}
    </>
  );
}

function ZoomButton({ icon, name, disabled, press }: { icon: 'add' | 'less'; name: string; disabled: boolean; press: () => void }) {
  return (
    // It keeps the focus when it can go no further, so it is not `disabled`.
    <button type="button" aria-label={name} title={name} aria-disabled={disabled} onClick={press}>
      <Icon name={icon} />
    </button>
  );
}

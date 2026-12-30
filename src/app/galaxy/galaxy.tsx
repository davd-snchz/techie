'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { arms, periods, type Arm, type Period } from '@/rules/galaxy';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import { useOver } from '../use-over';
import styles from './galaxy.module.css';
import { listenToHands } from './gestures';
import { Panel } from './panel';
import { openSky, type Sky } from './sky';
import type { Star } from './star';
import { usePassing, type HasPassed } from './use-passing';

/** In days. Those that fit are written. */
const distances = [1, 3, 7, 14, 30, 90, 180, 365];
const oneStep = 1.5;

const allPeriods = Object.keys(periods) as Period[];

type Props = {
  /** In the order of who speaks first. */
  stars: Star[];
  /** How many Opportunities are ahead, which may be more than the Stars. */
  total: number;
  passed: HasPassed;
};

/**
 * The Opportunities as Stars around the Black Hole. Without any, only its curves. One can be selected, and stays so
 * under the layer with its details.
 */
export function Galaxy({ stars, total, passed }: Props) {
  const t = useTranslations('Galaxy');
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky>(null);
  const panel = useRef<HTMLElement>(null);
  const [days, setDays] = useState(periods.week);
  const [chosen, choose] = useChosen();
  const selected = stars.find(({ id }) => id === chosen);
  const selectedId = selected?.id ?? null;
  const isEmpty = stars.length === 0;
  const isHoleEmpty = passed.ids.length === 0;
  const router = useRouter();
  const list = useOver()('/passed');
  /** What was in the Black Hole the last time that the Stars were shown. */
  const wasInHole = useRef(new Set<string>());

  useEffect(() => {
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const opened = openSky(canvas.current!, { still: () => lessMotion.matches, onFit: setDays });
    sky.current = opened;
    return () => opened.close();
  }, []);

  const swallowed = usePassing(sky, passed);
  // The line takes room from the names.
  useEffect(() => sky.current?.measureAgain(), [swallowed]);

  useEffect(() => {
    const signs = {
      arms: Object.fromEntries(arms.map((arm) => [arm, t(`arms.${arm}`)])) as Record<Arm, string>,
      distances: distances.map((days) => ({ days, words: t('distance', { days }) })),
    };
    sky.current?.write(isEmpty ? null : signs, t('passed', { count: passed.ids.length }));
  }, [t, isEmpty, passed]);

  useEffect(() => {
    sky.current?.show(stars, new Set(stars.map(({ id }) => id).filter((id) => wasInHole.current.has(id))));
    wasInHole.current = new Set(passed.ids);
  }, [stars, passed]);
  // After `show`, because it is about the same Stars.
  useEffect(() => sky.current?.select(selectedId, panel.current), [selectedId, stars]);

  useEffect(() => {
    if (isEmpty && isHoleEmpty) return;
    return listenToHands(canvas.current!, {
      zoom: (factor) => sky.current?.zoom(factor),
      point: (spot) => sky.current?.point(spot),
      press: (spot, hand) => {
        if (sky.current?.isHole(spot)) return router.push(list, { scroll: false });
        const id = sky.current?.at(spot, hand) ?? null;
        choose((before) => (id === before ? null : id));
      },
    });
  }, [isEmpty, isHoleEmpty, choose, router, list]);

  useEffect(() => {
    const letGo = (event: KeyboardEvent) => {
      // The Escape that closes a layer is not for what is under it.
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) choose(null);
    };
    window.addEventListener('keydown', letGo);
    return () => window.removeEventListener('keydown', letGo);
  }, [choose]);

  return (
    <>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div className={styles.top}>
        {!isEmpty && (
          <>
            <Choice
              label={t('period')}
              name="period"
              options={allPeriods.map((value) => ({ value, words: t(`periods.${value}`) }))}
              current={allPeriods.find((period) => periods[period] === days) ?? null}
              action={(form) => sky.current?.fit(periods[form.get('period') as Period])}
            />
            {total > stars.length && (
              <p className={styles.line}>
                {t('firstOnes', { shown: stars.length, total })} <Link href="/">{t('all')}</Link>
              </p>
            )}
          </>
        )}
        <div className={styles.sinceVisit} aria-live="polite">
          {swallowed > 0 && <p className={styles.line}>{t('sinceVisit', { count: swallowed })}</p>}
        </div>
      </div>
      {!isEmpty && (
        <>
          <div className={styles.zoom}>
            <ZoomButton icon="add" name={t('closer')} disabled={days === periods.week} press={() => sky.current?.zoom(oneStep)} />
            <ZoomButton icon="less" name={t('further')} disabled={days >= periods.year} press={() => sky.current?.zoom(1 / oneStep)} />
          </div>
          {selected && <Panel key={selected.id} ref={panel} star={selected} />}
        </>
      )}
    </>
  );
}

/**
 * Which one is selected. The one whose details are opened is too, also when they come from their own address or from
 * adding it, so that closing them leaves the person at its Star.
 */
function useChosen() {
  const { id: open } = useParams<{ id?: string }>();
  const [chosen, choose] = useState(open ?? null);
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) choose(open);
  }
  return [chosen, choose] as const;
}

function ZoomButton({ icon, name, disabled, press }: { icon: 'add' | 'less'; name: string; disabled: boolean; press: () => void }) {
  return (
    // It keeps the focus when it can go no further, so it is not `disabled`.
    <button type="button" aria-label={name} title={name} aria-disabled={disabled} onClick={press}>
      <Icon name={icon} />
    </button>
  );
}

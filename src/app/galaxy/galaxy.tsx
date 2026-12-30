'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOver } from '../use-over';
import { viewUnder } from '../view';
import styles from './galaxy.module.css';
import { GalaxyView, type GalaxyHandle } from './galaxy-view';
import { Options } from './options';
import type { Star } from './star';
import { useGalaxyOptions } from './use-galaxy-options';
import { useKeptFocus } from './use-kept-focus';
import { usePassing, type InTheHole } from './use-passing';

type Props = {
  /** In the order of who speaks first. */
  stars: Star[];
  /** How many Opportunities are ahead, which may be more than the Stars. */
  total: number;
  passed: InTheHole;
  /** The cookie with the options, as the server was given it. */
  kept: string | undefined;
};

/**
 * A person's own Opportunities as Stars around the Black Hole. One can be selected, and stays so under the layer with
 * its details.
 */
export function Galaxy({ stars: all, total, passed, kept }: Props) {
  const t = useTranslations('Galaxy');
  const view = useRef<GalaxyHandle>(null);
  const [options, change] = useGalaxyOptions(kept);
  const { amount, turn } = options;
  const stars = useMemo(() => (amount === 'all' ? all : all.slice(0, Number(amount))), [all, amount]);
  const [chosen, choose] = useChosen();
  const router = useRouter();
  const list = useOver()('/passed');
  const openHole = useCallback(() => {
    // What opens the layer has the focus, so that it comes back here.
    view.current?.hole()?.focus({ preventScroll: true, focusVisible: false });
    router.push(list, { scroll: false });
  }, [router, list]);

  const swallowed = usePassing(view, passed);
  // The line takes room from the names.
  useEffect(() => view.current?.measureAgain(), [swallowed]);

  const address = usePathname();
  // Without a list, the name of the view says where the person is.
  useKeptFocus(address === viewUnder(address), () => view.current?.stop() ?? document.querySelector<HTMLElement>('main h1'));

  return (
    <GalaxyView
      ref={view}
      stars={stars}
      passed={passed.ids}
      chosen={chosen}
      choose={choose}
      options={options}
      turnOrStop={() => change({ turn: turn === 'on' ? 'off' : 'on' })}
      openHole={openHole}
      underPeriod={
        <>
          {amount === 'all' && total > stars.length && (
            <p className={styles.line}>
              {t('firstOnes', { shown: stars.length, total })} <Link href="/">{t('all')}</Link>
            </p>
          )}
          <div className={styles.sinceVisit} aria-live="polite">
            {swallowed > 0 && <p className={styles.line}>{t('sinceVisit', { count: swallowed })}</p>}
          </div>
        </>
      }
      moreButtons={<Options options={options} change={change} />}
    />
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

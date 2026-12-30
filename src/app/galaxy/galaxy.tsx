'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arms, periods, type Arm, type Period } from '@/rules/galaxy';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import { useOver } from '../use-over';
import { viewUnder } from '../view';
import styles from './galaxy.module.css';
import { listenToHands } from './gestures';
import { Options } from './options';
import { Panel } from './panel';
import { openSky, type Sky } from './sky';
import type { Focused, Star } from './star';
import { StarList, type StarListHandle } from './star-list';
import { useGalaxyOptions } from './use-galaxy-options';
import { useKeptFocus } from './use-kept-focus';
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
  /** The cookie with the options, as the server was given it. */
  kept: string | undefined;
};

/**
 * The Opportunities as Stars around the Black Hole. Without any, only its curves. One can be selected, and stays so
 * under the layer with its details.
 */
export function Galaxy({ stars: all, total, passed, kept }: Props) {
  const t = useTranslations('Galaxy');
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky>(null);
  const panel = useRef<HTMLElement>(null);
  const buttons = useRef<StarListHandle>(null);
  const [days, setDays] = useState(periods.week);
  const [options, change] = useGalaxyOptions(kept);
  const { amount, minutes, lines, turn } = options;
  const stars = useMemo(() => (amount === 'all' ? all : all.slice(0, Number(amount))), [all, amount]);
  const [chosen, choose] = useChosen();
  /** Pressing the one that is selected lets go of it. */
  const press = useCallback((id: string | null) => choose((before) => (id === before ? null : id)), [choose]);
  const focus = useCallback((on: Focused | null) => sky.current?.focus(on), []);
  const selected = stars.find(({ id }) => id === chosen);
  const selectedId = selected?.id ?? null;
  const isEmpty = stars.length === 0;
  const isHoleEmpty = passed.ids.length === 0;
  const router = useRouter();
  const list = useOver()('/passed');
  const openHole = useCallback(() => router.push(list, { scroll: false }), [router, list]);
  const hasPassed = t('passed', { count: passed.ids.length });
  /** What was in the Black Hole the last time that the Stars were shown. */
  const wasInHole = useRef(new Set<string>());

  useEffect(() => {
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const opened = openSky(canvas.current!, { still: () => lessMotion.matches, onFit: setDays });
    sky.current = opened;
    return () => opened.close();
  }, []);

  const minutesPerTurn = turn === 'off' ? null : Number(minutes);
  // Empty, the curves are all there is, and nowhere says how to bring them back.
  const hasLines = isEmpty || lines === 'with';
  useEffect(() => {
    const set = () => sky.current?.set({ minutesPerTurn, lines: hasLines });
    set();
    // What it does by itself depends on it.
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    lessMotion.addEventListener('change', set);
    return () => lessMotion.removeEventListener('change', set);
  }, [minutesPerTurn, hasLines]);

  const swallowed = usePassing(sky, passed);
  // The line takes room from the names.
  useEffect(() => sky.current?.measureAgain(), [swallowed]);

  useEffect(() => {
    const signs = {
      arms: Object.fromEntries(arms.map((arm) => [arm, t(`arms.${arm}`)])) as Record<Arm, string>,
      distances: distances.map((days) => ({ days, words: t('distance', { days }) })),
    };
    sky.current?.write(isEmpty ? null : signs, hasPassed);
  }, [t, isEmpty, hasPassed]);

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
        if (sky.current?.isHole(spot)) {
          // What opens the layer has the focus, so that it comes back here.
          buttons.current?.hole()?.focus({ preventScroll: true, focusVisible: false });
          return openHole();
        }
        press(sky.current?.at(spot, hand) ?? null);
      },
      take: (spot) => sky.current?.take(spot) ?? false,
      pull: (spot) => sky.current?.pull(spot),
      turn: (across, down) => sky.current?.turn(across, down),
      letGo: () => sky.current?.letGo(),
    });
  }, [isEmpty, isHoleEmpty, press, openHole]);

  useEffect(() => {
    const letGo = (event: KeyboardEvent) => {
      // The Escape that closes a layer, or the options, is not for what is under it.
      if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) choose(null);
    };
    window.addEventListener('keydown', letGo);
    return () => window.removeEventListener('keydown', letGo);
  }, [choose]);

  const address = usePathname();
  // Without a list, the name of the view says where the person is.
  useKeptFocus(address === viewUnder(address), () => buttons.current?.stop() ?? document.querySelector<HTMLElement>('main h1'));

  const stopButton = (
    <button type="button" className={styles.turn} aria-label={t(`turn.${turn}`)} title={t(`turn.${turn}`)} onClick={() => change({ turn: turn === 'on' ? 'off' : 'on' })}>
      <Icon name={turn === 'on' ? 'pause' : 'next'} />
    </button>
  );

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
            {amount === 'all' && total > stars.length && (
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
      {!(isEmpty && isHoleEmpty) && <StarList ref={buttons} stars={stars} selectedId={selectedId} passed={hasPassed} focus={focus} press={press} openHole={openHole} />}
      {selected && <Panel key={selected.id} ref={panel} star={selected} />}
      {isEmpty ? (
        <div className={styles.buttons}>{stopButton}</div>
      ) : (
        <div className={styles.buttons}>
          <Options options={options} change={change} />
          {stopButton}
          <ZoomButton icon="add" name={t('closer')} disabled={days === periods.week} press={() => sky.current?.zoom(oneStep)} />
          <ZoomButton icon="less" name={t('further')} disabled={days >= periods.year} press={() => sky.current?.zoom(1 / oneStep)} />
        </div>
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

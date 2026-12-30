'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Dispatch, type Ref, type SetStateAction } from 'react';
import { arms, periods, type Arm, type Period } from '@/rules/galaxy';
import type { GalaxyOptions } from '@/rules/galaxy-options';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import styles from './galaxy.module.css';
import { listenToHands } from './gestures';
import { Panel } from './panel';
import { openSky, type Sky } from './sky';
import type { Focused, Star } from './star';
import { StarList, type StarListHandle } from './star-list';

/** In days. Those that fit are written. */
const distances = [1, 3, 7, 14, 30, 90, 180, 365];
const oneStep = 1.5;

const allPeriods = Object.keys(periods) as Period[];

/** What is told to it from outside. */
export type GalaxyHandle = Pick<Sky, 'swallow' | 'measureAgain'> & StarListHandle;

type Props = {
  ref?: Ref<GalaxyHandle>;
  /** Those that are drawn, in the order of who speaks first. */
  stars: Star[];
  /** The Opportunities in the Black Hole. */
  passed: string[];
  chosen: string | null;
  choose: Dispatch<SetStateAction<string | null>>;
  options: Pick<GalaxyOptions, 'minutes' | 'lines' | 'turn'>;
  turnOrStop: () => void;
  /** Without it, the Black Hole says how many have passed but does not open. */
  openHole?: () => void;
  /** It is a part of a longer page, which goes first: the wheel, a vertical finger and two of them are for the page. */
  inPage?: boolean;
  /** Under how much time fits. */
  lines?: React.ReactNode;
  /** Over the other buttons. */
  moreButtons?: React.ReactNode;
};

/**
 * The Galaxy to look at and to touch, with its panel and its buttons. Whoever shows it says which Stars there are and
 * keeps what is chosen. Without any Star, only its curves.
 */
export function GalaxyView({ ref, stars, passed, chosen, choose, options: { minutes, lines: curves, turn }, turnOrStop, openHole, inPage = false, lines, moreButtons }: Props) {
  const t = useTranslations('Galaxy');
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky>(null);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<StarListHandle>(null);
  const [days, setDays] = useState(periods.week);
  /** Pressing the one that is selected lets go of it. */
  const press = useCallback((id: string | null) => choose((before) => (id === before ? null : id)), [choose]);
  const focus = useCallback(
    (on: Focused | null) => {
      // The page only follows the button, which nobody sees, and the ring is in the drawing.
      if (on && inPage) canvas.current?.scrollIntoView({ block: 'nearest' });
      sky.current?.focus(on);
    },
    [inPage],
  );
  const selected = stars.find(({ id }) => id === chosen);
  const selectedId = selected?.id ?? null;
  const isEmpty = stars.length === 0;
  const isHoleEmpty = passed.length === 0;
  const hasPassed = t('passed', { count: passed.length });
  /** What was in the Black Hole the last time that the Stars were shown. */
  const wasInHole = useRef(new Set<string>());

  const opensHole = !!openHole;
  useEffect(() => {
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const opened = openSky(canvas.current!, { still: () => lessMotion.matches, onFit: setDays, opensHole });
    sky.current = opened;
    return () => opened.close();
  }, [opensHole]);

  useImperativeHandle(ref, () => ({
    swallow: (fallen, done) => sky.current?.swallow(fallen, done),
    measureAgain: () => sky.current?.measureAgain(),
    stop: () => list.current?.stop() ?? null,
    hole: () => list.current?.hole() ?? null,
  }));

  const minutesPerTurn = turn === 'off' ? null : Number(minutes);
  // Empty, the curves are all there is, and nowhere says how to bring them back.
  const hasLines = isEmpty || curves === 'with';
  useEffect(() => {
    const set = () => sky.current?.set({ minutesPerTurn, lines: hasLines });
    set();
    // What it does by itself depends on it.
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    lessMotion.addEventListener('change', set);
    return () => lessMotion.removeEventListener('change', set);
  }, [minutesPerTurn, hasLines]);

  useEffect(() => {
    const signs = {
      arms: Object.fromEntries(arms.map((arm) => [arm, t(`arms.${arm}`)])) as Record<Arm, string>,
      distances: distances.map((days) => ({ days, words: t('distance', { days }) })),
    };
    sky.current?.write(isEmpty ? null : signs, hasPassed);
  }, [t, isEmpty, hasPassed]);

  useEffect(() => {
    sky.current?.show(stars, new Set(stars.map(({ id }) => id).filter((id) => wasInHole.current.has(id))));
    wasInHole.current = new Set(passed);
  }, [stars, passed]);
  // After `show`, because it is about the same Stars.
  useEffect(() => sky.current?.select(selectedId, panel.current), [selectedId, stars]);

  useEffect(() => {
    if (isEmpty && isHoleEmpty) return;
    return listenToHands(canvas.current!, {
      ...(inPage ? {} : { zoom: (factor) => sky.current?.zoom(factor) }),
      point: (spot) => sky.current?.point(spot),
      press: (spot, hand) => {
        if (openHole && sky.current?.isHole(spot)) return openHole();
        press(sky.current?.at(spot, hand) ?? null);
      },
      take: (spot) => sky.current?.take(spot) ?? false,
      pull: (spot) => sky.current?.pull(spot),
      turn: (across, down) => sky.current?.turn(across, down),
      letGo: () => sky.current?.letGo(),
    });
  }, [isEmpty, isHoleEmpty, inPage, press, openHole]);

  useEffect(() => {
    const letGo = (event: KeyboardEvent) => {
      // The Escape that closes a layer, or the options, is not for what is under it.
      if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) choose(null);
    };
    window.addEventListener('keydown', letGo);
    return () => window.removeEventListener('keydown', letGo);
  }, [choose]);

  const stopButton = (
    <button type="button" className={styles.turn} aria-label={t(`turn.${turn}`)} title={t(`turn.${turn}`)} onClick={turnOrStop}>
      <Icon name={turn === 'on' ? 'pause' : 'next'} />
    </button>
  );

  return (
    <>
      <canvas ref={canvas} className={`${styles.canvas} ${inPage ? styles.inPage : ''}`} aria-hidden="true" />
      <div className={styles.top}>
        {!isEmpty && (
          <Choice
            label={t('period')}
            name="period"
            options={allPeriods.map((value) => ({ value, words: t(`periods.${value}`) }))}
            current={allPeriods.find((period) => periods[period] === days) ?? null}
            action={(form) => sky.current?.fit(periods[form.get('period') as Period])}
          />
        )}
        {lines}
      </div>
      {!(isEmpty && isHoleEmpty) && <StarList ref={list} stars={stars} selectedId={selectedId} passed={hasPassed} focus={focus} press={press} openHole={openHole} />}
      {selected && <Panel key={selected.id} ref={panel} star={selected} />}
      {isEmpty ? (
        <div className={styles.buttons}>{stopButton}</div>
      ) : (
        <div className={styles.buttons}>
          {moreButtons}
          {stopButton}
          <ZoomButton icon="add" name={t('closer')} disabled={days === periods.week} press={() => sky.current?.zoom(oneStep)} />
          <ZoomButton icon="less" name={t('further')} disabled={days >= periods.year} press={() => sky.current?.zoom(1 / oneStep)} />
        </div>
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

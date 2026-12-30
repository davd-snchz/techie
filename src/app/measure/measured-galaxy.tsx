'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { nothingYet, tallied, type Tally } from '@/rules/frame-tally';
import { firstOptions } from '@/rules/galaxy-options';
import type { Dropped } from '@/rules/galaxy-smooth';
import galaxy from '../galaxy/galaxy.module.css';
import { GalaxyView } from '../galaxy/galaxy-view';
import type { OnMeasure } from '../galaxy/sky';
import type { Star } from '../galaxy/star';
import styles from './measured-galaxy.module.css';

const passed: string[] = [];

type Measured = { untouched: Tally; touched: Tally; dropped: readonly Dropped[] };
const nothingMeasured: Measured = { untouched: nothingYet, touched: nothingYet, dropped: [] };

/**
 * The real Galaxy, saying how many frames a second it reaches and what it has dropped. Its words are only in English and
 * here, because it is a tool to develop and the website never has it.
 */
export function MeasuredGalaxy({ stars }: { stars: Star[] }) {
  const [chosen, choose] = useState<string | null>(null);
  const [turn, setTurn] = useState(firstOptions.turn);
  const measured = useRef(nothingMeasured);
  const fingers = useRef(new Set<number>());

  useEffect(() => {
    const stop = new AbortController();
    const down = ({ pointerId }: PointerEvent) => fingers.current.add(pointerId);
    const up = ({ pointerId }: PointerEvent) => fingers.current.delete(pointerId);
    addEventListener('pointerdown', down, { capture: true, signal: stop.signal });
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, up, { capture: true, signal: stop.signal });
    return () => stop.abort();
  }, []);

  const onMeasure: OnMeasure = useCallback((milliseconds, dropped) => {
    const which = fingers.current.size > 0 ? 'touched' : 'untouched';
    measured.current = { ...measured.current, [which]: tallied(measured.current[which], milliseconds), dropped };
  }, []);

  return (
    <GalaxyView
      stars={stars}
      passed={passed}
      chosen={chosen}
      choose={choose}
      options={{ ...firstOptions, turn }}
      turnOrStop={() => setTurn(turn === 'on' ? 'off' : 'on')}
      onMeasure={onMeasure}
      underPeriod={<Meter read={() => measured.current} />}
    />
  );
}

/** On its own, so that writing it once a second does not touch the Galaxy. */
function Meter({ read }: { read: () => Measured }) {
  const [{ untouched, touched, dropped }, show] = useState(nothingMeasured);
  const latest = useRef(read);
  useEffect(() => {
    const timer = setInterval(() => show(latest.current()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className={galaxy.line}>
      <table className={styles.meter}>
        <thead>
          <tr>
            <th scope="col">Frames/s</th>
            <th scope="col">now</th>
            <th scope="col">usual</th>
            <th scope="col">lowest</th>
            <th scope="col">longest</th>
          </tr>
        </thead>
        <tbody>
          <Row name="At rest" tally={untouched} />
          <Row name="Touched" tally={touched} />
        </tbody>
      </table>
      <p>Dropped: {dropped.join(', ') || 'nothing'}</p>
    </div>
  );
}

function Row({ name, tally: { last, usual, lowest, longest } }: { name: string; tally: Tally }) {
  return (
    <tr>
      <th scope="row">{name}</th>
      {[last, usual, lowest].map((rate, index) => (
        <td key={index}>{rate?.toFixed(0) ?? '–'}</td>
      ))}
      <td>{longest ? `${longest.toFixed(0)} ms` : '–'}</td>
    </tr>
  );
}

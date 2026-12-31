import { useId } from 'react';
import type { Branch } from '@/rules/branches';
import { inLastWeek } from '@/rules/next-date';
import { closeness } from '@/rules/spikes';
import fading from '../ui/faded.module.css';
import { Hatch, star, stars } from '../ui/shapes';
import styles from './branch-shape.module.css';

type Props = {
  branch: Branch;
  applied: boolean;
  /** The one that speaks first, which is larger. */
  first?: boolean;
};

const height = 48;
const middle = height / 2;

/**
 * A branch of the Timeline of a phone, leaving the line at its left edge, and the drawing of each Post in the Feed. The shape says which date it is, and
 * the length how close. The words next to it say the same.
 */
export function BranchShape({ branch: { date, isNext, lasts }, applied, first = false }: Props) {
  const hatch = useId();
  const size = first ? { width: 240, shortest: 110, longest: 184, half: 13 } : { width: 124, shortest: 28, longest: 82, half: isNext ? 7 : 3 };
  const tip = size.shortest + (size.longest - size.shortest) * closeness(date.daysLeft);
  const opening = date.name === 'opens';
  const isEvent = date.name === 'starts' || date.name === 'ends';
  const closesToday = date.name === 'closes' && date.daysLeft === 0 && isNext && !applied;
  const look = `${styles.shape} ${fading.shape} ${first ? styles.first : ''} ${isNext ? '' : styles.later} ${date.urgent && isNext ? styles.urgent : ''}`;

  return (
    <svg className={look} viewBox={`0 0 ${size.width} ${height}`} aria-hidden="true">
      {opening && <Hatch id={hatch} />}
      <path
        className={`${styles.blade} ${applied && !opening ? styles.hollow : ''}`}
        style={opening ? { fill: `url(#${hatch})` } : undefined}
        d={`M0 ${middle - size.half}L${round(tip)} ${middle}L0 ${middle + size.half}Z`}
      />
      {opening && <path className={styles.outlined} d={star(tip + 4, middle, isNext ? 14 : 11, stars.opening)} />}
      {closesToday && <path className={styles.solid} d={star(tip, middle, 23, stars.closesToday)} />}
      {isEvent && (
        <>
          {lasts && <path className={styles.solid} d={`M${round(tip + 6)} ${middle - 6}L${round(tip + 42)} ${middle}L${round(tip + 6)} ${middle + 6}Z`} />}
          <path className={styles.solid} d={star(tip + 6, middle, burstRadius(date.daysLeft, isNext), stars.event)} />
        </>
      )}
    </svg>
  );
}

/** An Event is larger in its last week. */
const burstRadius = (daysLeft: number, isNext: boolean) => (isNext ? 14 : 9) + (inLastWeek(daysLeft) ? 5 : 0);

const round = (length: number) => Number(length.toFixed(2));

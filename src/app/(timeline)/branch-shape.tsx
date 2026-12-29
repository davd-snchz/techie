import { useId } from 'react';
import type { Branch } from '@/rules/branches';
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
 * A branch of the Timeline of a phone, leaving the line at its left edge. The shape says which date it is, and
 * the length how close. The words next to it say the same.
 */
export function BranchShape({ branch: { date, isNext, lasts }, applied, first = false }: Props) {
  const hatch = useId();
  const size = first ? { width: 240, shortest: 110, longest: 184, half: 13 } : { width: 124, shortest: 28, longest: 82, half: isNext ? 7 : 3 };
  const tip = size.shortest + (size.longest - size.shortest) * closeness(date.daysLeft);
  const opening = date.name === 'opens';
  const isEvent = date.name === 'starts' || date.name === 'ends';
  const closesToday = date.name === 'closes' && date.daysLeft === 0 && isNext && !applied;
  const look = `${styles.shape} ${first ? styles.first : ''} ${isNext ? '' : styles.later} ${date.urgent && isNext ? styles.urgent : ''}`;

  return (
    <svg className={look} viewBox={`0 0 ${size.width} ${height}`} aria-hidden="true">
      {opening && (
        <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <rect className={styles.ground} width="7" height="7" />
          <rect className={styles.solid} width="2" height="7" />
        </pattern>
      )}
      <path
        className={`${styles.blade} ${applied && !opening ? styles.hollow : ''}`}
        style={opening ? { fill: `url(#${hatch})` } : undefined}
        d={`M0 ${middle - size.half}L${round(tip)} ${middle}L0 ${middle + size.half}Z`}
      />
      {opening && <path className={styles.outlined} d={star(tip + 4, isNext ? 14 : 11, { points: 4, waist: 0.2 })} />}
      {closesToday && <path className={styles.solid} d={star(tip, 23, { points: 4, waist: 0.12, minor: 0.42 })} />}
      {isEvent && (
        <>
          {lasts && <path className={styles.solid} d={`M${round(tip + 6)} ${middle - 6}L${round(tip + 42)} ${middle}L${round(tip + 6)} ${middle + 6}Z`} />}
          <path className={styles.solid} d={star(tip + 6, burstRadius(date.daysLeft, isNext), { points: 12, waist: 0.5 })} />
        </>
      )}
    </svg>
  );
}

/** From 1, today, to 0, more than half a year away. */
const closeness = (daysLeft: number) => 1 - Math.min(1, Math.log(1 + daysLeft) / Math.log(200));

/** An Event is larger in its last week. */
const burstRadius = (daysLeft: number, isNext: boolean) => (isNext ? 14 : 9) + (daysLeft <= 7 ? 5 : 0);

/** A star of straight needles. `minor` puts shorter ones between them. */
export function star(x: number, radius: number, { points, waist, minor, y = middle }: { points: number; waist: number; minor?: number; y?: number }): string {
  const needles = minor ? points * 2 : points;
  const at = (length: number, turn: number) => {
    const angle = turn * 2 * Math.PI - Math.PI / 2;
    return `${round(x + length * Math.cos(angle))} ${round(y + length * Math.sin(angle))}`;
  };
  const corners = Array.from({ length: needles }, (_, needle) => [
    at(minor && needle % 2 ? radius * minor : radius, needle / needles),
    at(radius * waist, (needle + 0.5) / needles),
  ]);
  return `M${corners.flat().join('L')}Z`;
}

const round = (length: number) => Number(length.toFixed(2));

import { memo, useId } from 'react';
import { bentLine } from '@/rules/bend';
import { lengthOf } from '@/rules/grow';
import { inLastWeek } from '@/rules/next-date';
import { speaking, type Spike } from '@/rules/spikes';
import { Icon } from '../ui/icons';
import { Hatch, star, stars } from '../ui/shapes';
import type { Shown } from './opportunity-words';
import styles from './spike-shape.module.css';

type ShapeProps = {
  spike: Spike<Shown>;
  /** Whether it is out, or on its way. */
  speaks: boolean;
  /** Where the spikes of its side leave the line. */
  base: number;
};

/**
 * A spike, with the blade or the burst of its Next Date at the tip, which can only be seen while it is out. It is one
 * drawing for both, and `useBend` takes it from one to the other: here it is as if it had already arrived.
 */
export const SpikeShape = memo(function SpikeShape({ spike, speaks, base }: ShapeProps) {
  const hatch = useId();
  const { opportunity, branch, side, x } = spike;
  const { date, lasts } = branch;
  const applied = opportunity.status === 'applied';
  const opens = date.name === 'opens';
  const look = applied && !opens ? styles.hollow : '';
  const fill = opens ? { fill: `url(#${hatch})` } : undefined;
  const isEvent = side === 'down';
  const burst = inLastWeek(date.daysLeft) ? 22 : 18;
  const tip = isEvent ? (
    <>
      {lasts && <path className={styles.solid} d="M0 -8L52 0L0 8Z" />}
      <path className={styles.solid} d={star(0, 0, burst, stars.event)} />
    </>
  ) : (
    <>
      <path
        className={`${styles.solid} ${styles.outlined} ${look}`}
        style={fill}
        d={opens ? `M0 -13L${speaking.blade} 0L12 13L7 1.5Z` : `M${-speaking.blade} -13L0 0L${12 - speaking.blade} 13L${7 - speaking.blade} 1.5Z`}
      />
      {date.name === 'closes' && date.daysLeft === 0 && !applied && (
        <path className={styles.solid} d={star(0, 0, 24, stars.closesToday)} />
      )}
    </>
  );
  const left = isEvent ? -burst : opens ? 0 : -speaking.blade;
  const drawn = drawnAs(spike, speaks ? 1 : 0);

  return (
    <svg
      data-drawn={opportunity.id}
      className={`${styles.spike} ${date.urgent ? styles.urgent : ''} ${speaks ? styles.speaks : ''}`}
      style={{ left: round(x), top: base }}
    >
      {opens && <Hatch id={hatch} />}
      <path data-around className={styles.around} d={drawn.blade} opacity={drawn.around} />
      <path data-spike={opportunity.id} className={`${styles.solid} ${styles.outlined} ${look}`} style={fill} d={drawn.blade} />
      <g data-tip className={styles.tip} transform={drawn.tip} visibility={drawn.tipIs}>
        <g className={styles.halo}>{tip}</g>
        {tip}
        {applied && (
          <g transform={`translate(${left - 26} -10)`}>
            <Icon name="applied" />
          </g>
        )}
      </g>
    </svg>
  );
});

/** What changes in the drawing of a spike as it grows, from 0 to 1, and with its tip bent so many pixels from its place. */
export function drawnAs(spike: Pick<Spike<unknown>, 'length' | 'side'>, grown: number, by = 0) {
  const line = bentLine(lengthOf(spike, grown), by);
  const { x, up } = line.at(-1)!;
  const size = Math.max(0, grown);
  return {
    blade: blade(line, 5 + size, spike.side),
    /** What sets it apart from the ones behind it. */
    around: round(Math.min(1, size)),
    tip: `translate(${round(x)} ${round(spike.side === 'up' ? -up : up)}) scale(${round(size)})`,
    tipIs: size > 0 ? 'visible' : 'hidden',
  } as const;
}

/** From its base, at 0, to a sharp tip. */
function blade(line: ReturnType<typeof bentLine>, half: number, side: Spike<unknown>['side']): string {
  const last = line.length - 1;
  const edge = (way: number) =>
    line.map(({ x, up }, piece) => `${round(x + way * half * (1 - piece / last))} ${round(side === 'up' ? -up : up)}`);
  return `M${edge(-1).join('L')}L${edge(1).reverse().slice(1).join('L')}Z`;
}

const round = (length: number) => Number(length.toFixed(2));

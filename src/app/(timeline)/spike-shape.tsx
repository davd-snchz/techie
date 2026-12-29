import { useId } from 'react';
import { bentLine } from '@/rules/bend';
import { slant, speaking, type Spike } from '@/rules/spikes';
import { Icon } from '../ui/icons';
import { star } from './branch-shape';
import type { Shown } from './opportunity-words';
import styles from './spike-shape.module.css';

/** Every spike at rest: only a shape, with no words. The base of each side is where its spikes leave the line. */
export function SpikesAtRest({ spikes, base }: { spikes: Spike<Shown>[]; base: Record<Spike<Shown>['side'], number> }) {
  const hatch = useId();
  return (
    <>
      <Hatch id={hatch} />
      {spikes.map((spike) => {
        const { opportunity, branch, side, x } = spike;
        const { name, urgent } = branch.date;
        const hollow = opportunity.status === 'applied' && name !== 'opens';
        return (
          <path
            key={opportunity.id}
            data-spike={opportunity.id}
            className={`${styles.rest} ${urgent ? styles.urgent : ''} ${hollow ? styles.hollow : ''}`}
            style={name === 'opens' ? { fill: `url(#${hatch})` } : undefined}
            transform={`translate(${round(x)} ${base[side]})`}
            d={restingBlade(spike)}
          />
        );
      })}
    </>
  );
}

/** The spike of the one that speaks: longer, and with the blade or the burst of its Next Date at the tip. */
export function SpeakingSpike({ spike, base }: { spike: Spike<Shown>; base: number }) {
  const hatch = useId();
  const { opportunity, branch, side, x, length } = spike;
  const { date, lasts } = branch;
  const applied = opportunity.status === 'applied';
  const opens = date.name === 'opens';
  const isEvent = side === 'down';
  const burst = date.daysLeft <= 7 ? 22 : 18;
  const tip = isEvent ? (
    <>
      {lasts && <path className={styles.solid} d="M0 -8L52 0L0 8Z" />}
      <path className={styles.solid} d={star(0, burst, { points: 12, waist: 0.5, y: 0 })} />
    </>
  ) : (
    <>
      <path
        className={`${styles.solid} ${styles.outlined} ${applied && !opens ? styles.hollow : ''}`}
        style={opens ? { fill: `url(#${hatch})` } : undefined}
        d={opens ? `M0 -13L${speaking.blade} 0L12 13L7 1.5Z` : `M${-speaking.blade} -13L0 0L${12 - speaking.blade} 13L${7 - speaking.blade} 1.5Z`}
      />
      {date.name === 'closes' && date.daysLeft === 0 && !applied && (
        <path className={styles.solid} d={star(0, 24, { points: 4, waist: 0.12, minor: 0.42, y: 0 })} />
      )}
    </>
  );
  const left = isEvent ? -burst : opens ? 0 : -speaking.blade;

  return (
    <g data-speaks={opportunity.id} transform={`translate(${round(x)} ${base})`} className={date.urgent ? styles.urgent : ''}>
      <Hatch id={hatch} />
      <path
        className={`${styles.solid} ${styles.speaks} ${styles.grows}`}
        style={{ '--from': round(length / speaking.length) } as React.CSSProperties}
        d={speakingBlade(spike)}
      />
      <g transform={`translate(${speaking.length * slant} ${side === 'up' ? -speaking.length : speaking.length})`}>
        <g data-tip className={`${styles.tip} ${styles.appears}`}>
          <g className={styles.halo}>{tip}</g>
          {tip}
          {applied && (
            <g transform={`translate(${left - 26} -10)`}>
              <Icon name="applied" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

function Hatch({ id }: { id: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
      <rect className={styles.ground} width="6" height="6" />
      <rect className={styles.solid} width="2" height="6" />
    </pattern>
  );
}

type Shape = Pick<Spike<unknown>, 'length' | 'side'>;

/** How a spike is drawn at rest and when it speaks, with its tip bent so many pixels from its place. */
export const restingBlade = ({ length, side }: Shape, by = 0) => blade(bentLine(length, by), 5, side);
export const speakingBlade = ({ side }: Shape, by = 0) => blade(bentLine(speaking.length, by), 7, side);

/** From its base, at 0, to a sharp tip. */
function blade(line: ReturnType<typeof bentLine>, half: number, side: Shape['side']): string {
  const last = line.length - 1;
  const edge = (way: number) =>
    line.map(({ x, up }, piece) => `${round(x + way * half * (1 - piece / last))} ${round(side === 'up' ? -up : up)}`);
  return `M${edge(-1).join('L')}L${edge(1).reverse().slice(1).join('L')}Z`;
}

const round = (length: number) => Number(length.toFixed(2));

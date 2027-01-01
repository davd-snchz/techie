import { speaking, type Spike } from './spikes';
import { pullAll, type Moving, type Spring } from './spring';

/** How the spike of the one that speaks comes out, and how the one before it goes back in. */

/** From 0, at rest, to 1, all of it out. Only those that are not at rest. */
export type Growths<One> = ReadonlyMap<One, Moving>;

/** How far a spike reaches from the line while it grows. */
export const lengthOf = ({ length }: Pick<Spike<unknown>, 'length'>, grown: number): number => length + (speaking.length - length) * grown;

/** With a little bounce. */
const comingOut: Spring = { pull: 190, drag: 19 };
const goingBack: Spring = { pull: 190, drag: 24 };

/** How much each one has grown some seconds later: `out` comes out and the others go back. When nothing moves, it gives back the same ones. */
export function grow<One>(growths: Growths<One>, out: One | undefined, seconds: number): Growths<One> {
  const goals = new Map(out === undefined ? [] : [[out, 1]]);
  // What nobody would see is told in pixels.
  return pullAll(growths, goals, (one) => (one === out ? comingOut : goingBack), seconds, speaking.length);
}

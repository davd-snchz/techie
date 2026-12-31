import { speaking, type Spike } from './spikes';
import { hasArrived, inSteps, speedAfter, type Spring } from './spring';

/** How the spike of the one that speaks comes out, and how the one before it goes back in. */

/** From 0, at rest, to 1, all of it out. The speed is for each second. */
type Growth = { grown: number; speed: number };

/** Only those that are not at rest. */
export type Growths<One> = ReadonlyMap<One, Growth>;

/** How far a spike reaches from the line while it grows. */
export const lengthOf = ({ length }: Pick<Spike<unknown>, 'length'>, grown: number): number => length + (speaking.length - length) * grown;

/** With a little bounce. */
const comingOut: Spring = { pull: 190, drag: 19 };
const goingBack: Spring = { pull: 190, drag: 24 };
/** In seconds. */
const longestStep = 1 / 480;

/** How much each one has grown some seconds later: `out` comes out and the others go back. When nothing moves, it gives back the same ones. */
export function grow<One>(growths: Growths<One>, out: One | undefined, seconds: number): Growths<One> {
  const { steps, step } = inSteps(seconds, longestStep);
  const after = new Map<One, Growth>();
  let moves = false;
  for (const one of new Set(out === undefined ? growths.keys() : [...growths.keys(), out])) {
    const before = growths.get(one) ?? { grown: 0, speed: 0 };
    const [goal, spring] = one === out ? [1, comingOut] : [0, goingBack];
    if (before.grown === goal && before.speed === 0) {
      after.set(one, before);
      continue;
    }
    moves = true;
    let { grown, speed } = before;
    for (let done = 0; done < steps; done++) {
      speed = speedAfter(speed, goal - grown, spring, step);
      grown += speed * step;
    }
    // What nobody would see is told in pixels.
    if (!hasArrived((goal - grown) * speaking.length, speed * speaking.length)) after.set(one, { grown, speed });
    else if (goal === 1) after.set(one, { grown: 1, speed: 0 });
  }
  return moves ? after : growths;
}

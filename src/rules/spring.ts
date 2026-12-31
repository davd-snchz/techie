/** What pulls something towards where it goes, and what slows it down. */
export type Spring = { pull: number; drag: number };

/** Firmly, for what the hand holds. */
export const inTheHand: Spring = { pull: 900, drag: 55 };

/** After a pause, such as that of a slow screen, no more than this goes by, in seconds. */
const mostSeconds = 0.05;

/** The time that has passed in equal steps, none longer than `longest`: however slow the screen is, all moves the same way. */
export function inSteps(seconds: number, longest: number): { steps: number; step: number } {
  const passed = Math.min(seconds, mostSeconds);
  const steps = Math.ceil(passed / longest);
  return { steps, step: passed / steps };
}

/** How fast it goes a step later, when it is `left` pixels from where it goes. */
export const speedAfter = (speed: number, left: number, { pull, drag }: Spring, step: number): number => speed + (left * pull - speed * drag) * step;

/** Whether it is so close and so slow that nobody would see it move. */
export const hasArrived = (left: number, speed: number): boolean => Math.abs(left) < 0.3 && Math.abs(speed) < 3;

/** How far something is from its place, or from wherever it is counted, and how fast it goes, for each second. */
export type Moving = { at: number; speed: number };

/** In seconds, for what is only drawn. */
const longestStep = 1 / 480;

/**
 * Where each one is some seconds later, pulled towards its goal, or back to 0 if it has none. At 0 there is nothing to
 * remember of it. `size` is how many pixels a unit is. When nothing moves, it gives back the same ones.
 */
export function pullAll<One>(
  moving: ReadonlyMap<One, Moving>,
  goals: ReadonlyMap<One, number>,
  springOf: (one: One) => Spring,
  seconds: number,
  size = 1,
): ReadonlyMap<One, Moving> {
  const { steps, step } = inSteps(seconds, longestStep);
  const after = new Map<One, Moving>();
  let moves = false;
  for (const one of new Set([...moving.keys(), ...goals.keys()])) {
    const before = moving.get(one) ?? { at: 0, speed: 0 };
    const goal = goals.get(one) ?? 0;
    if (before.at === goal && before.speed === 0) {
      after.set(one, before);
      continue;
    }
    moves = true;
    let { at, speed } = before;
    const spring = springOf(one);
    for (let done = 0; done < steps; done++) {
      speed = speedAfter(speed, goal - at, spring, step);
      at += speed * step;
    }
    if (!hasArrived((goal - at) * size, speed * size)) after.set(one, { at, speed });
    else if (goal !== 0) after.set(one, { at: goal, speed: 0 });
  }
  return moves ? after : moving;
}

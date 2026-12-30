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

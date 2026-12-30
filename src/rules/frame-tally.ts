/**
 * The frames of an animation, counted by whole seconds: in the last one, in the slowest one and in all of them, with
 * none until the first is over. `longest` is the frame that took the longest, in milliseconds.
 */
export type Tally = { last: number | null; lowest: number | null; usual: number | null; longest: number; frames: number; time: number; before: { frames: number; time: number } };

export const nothingYet: Tally = { last: null, lowest: null, usual: null, longest: 0, frames: 0, time: 0, before: { frames: 0, time: 0 } };

const aSecond = 1000;
/** The frames of a second rarely add up to exactly one. */
const nearly = 0.001;

/** After one more frame, which came so many milliseconds after the one before. */
export function tallied(tally: Tally, milliseconds: number): Tally {
  const [frames, time] = [tally.frames + 1, tally.time + milliseconds];
  const longest = Math.max(tally.longest, milliseconds);
  if (time < aSecond - nearly) return { ...tally, frames, time, longest };
  const last = (frames * aSecond) / time;
  const before = { frames: tally.before.frames + frames, time: tally.before.time + time };
  return { last, lowest: Math.min(last, tally.lowest ?? last), usual: (before.frames * aSecond) / before.time, longest, frames: 0, time: 0, before };
}

/** What the Galaxy drops when it cannot keep up, in this order. Never the Stars, the names or the red. */
const inThisOrder = [
  // Some screens only go at 48 or 50.
  { what: 'sharpness', below: 45 },
  { what: 'collisions', below: 45 },
  // A browser may limit a page to 30 frames a second to save battery, and then nothing is wrong.
  { what: 'turn', below: 28 },
] as const;

export type Dropped = (typeof inThisOrder)[number]['what'];

/** How well it keeps up. `settling` is how long it still does not look, and `frames` the ones it is looking at, all in milliseconds. */
export type Pace = { dropped: number; settling: number; frames: readonly number[] };

/** While a page loads, or comes back, it is slow for other reasons. */
const settling = 1000;
/** For how long it looks before it decides. */
const looks = 2000;
/** The slowest ones do not count, one in so many. */
const forgiven = 10;
/** A frame that takes longer is a pause. */
const pause = 1000;

export const atFirst: Pace = { dropped: 0, settling, frames: [] };

/** After something that is not its fault, such as a hidden tab. What is dropped stays so. */
export const startAgain = ({ dropped }: Pace): Pace => ({ ...atFirst, dropped });

/** The person asks for the turn, so it is tried again. */
export const turnAgain = (pace: Pace): Pace => startAgain({ ...pace, dropped: Math.min(pace.dropped, inThisOrder.length - 1) });

export const droppedBy = ({ dropped }: Pace): Dropped[] => inThisOrder.slice(0, dropped).map(({ what }) => what);

/** After one more frame, which came so many milliseconds after the one before. It drops one thing at a time, and none comes back by itself. */
export function keepUp(pace: Pace, milliseconds: number): Pace {
  if (milliseconds > pause) return startAgain(pace);
  if (pace.settling > 0) return { ...pace, settling: pace.settling - milliseconds };
  const next = inThisOrder[pace.dropped];
  if (!next) return pace;
  const frames = [...pace.frames, milliseconds];
  if (sum(frames) < looks) return { ...pace, frames };
  const counted = frames.toSorted((one, other) => one - other).slice(0, -Math.ceil(frames.length / forgiven));
  const perSecond = (1000 * counted.length) / sum(counted);
  return { ...pace, dropped: pace.dropped + (perSecond < next.below ? 1 : 0), frames: [] };
}

const sum = (all: readonly number[]): number => all.reduce((total, one) => total + one, 0);

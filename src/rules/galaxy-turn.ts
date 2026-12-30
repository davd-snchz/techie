/** While a Star is selected, pulled or under the pointer, it turns this many times slower. */
const calmer = 7;

/** How fast the Galaxy turns by itself, in radians a second. It is `calm` while someone looks at a Star. */
export const turnSpeed = (minutes: number, calm: boolean): number => (2 * Math.PI) / (minutes * 60) / (calm ? calmer : 1);

type Pose = { turned: number; slant: number };

/** In radians for each pixel of the hand: a quarter of a turn in 360. */
const turning = Math.PI / 720;
const leaning = 0.004;
/** From nearly above to nearly from its side. Further than that, the Stars could not be told apart. */
const [least, most] = [0.35, 1.3];

/** After dragging the background so many pixels to the right and down. What is near goes with the hand. */
export const dragged = ({ turned, slant }: Pose, across: number, down: number): Pose => ({
  turned: turned - across * turning,
  slant: Math.min(most, Math.max(least, slant - down * leaning)),
});

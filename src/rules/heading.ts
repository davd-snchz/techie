/** Which way the mouse is going, from how it has moved, however much the hand trembles. */

export type Place = { x: number; y: number };

/** How far behind the pointer goes what follows it, in pixels: more than a hand trembles. */
const leash = 12;

export const distance = (from: Place, to: Place): number => Math.hypot(to.x - from.x, to.y - from.y);

/** Where what follows the pointer is once the pointer is at `place`: pulled along as if by a string, so it does not tremble. */
export function follow(behind: Place, place: Place): Place {
  const away = distance(behind, place);
  if (away <= leash) return behind;
  const left = leash / away;
  return { x: place.x + (behind.x - place.x) * left, y: place.y + (behind.y - place.y) * left };
}

/** Whether it is going up, more than to a side. */
export function isGoingUp(behind: Place, place: Place): boolean {
  const up = behind.y - place.y;
  return up > leash / 2 && up > Math.abs(place.x - behind.x);
}

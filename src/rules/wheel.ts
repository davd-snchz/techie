/** How the wheel moves the line of the Timeline of a wide screen, and when it is for the page. */

type Turned = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'ctrlKey' | 'shiftKey'>;

/** In pixels, for the browsers that count the wheel in lines. */
const aLine = 32;

/** How many pixels the wheel asks for, or `null` if it is not for the line: the zoom, and what already goes sideways. */
export function wheelTurn({ deltaX, deltaY, deltaMode, ctrlKey, shiftKey }: Turned, aScreen: number): number | null {
  if (ctrlKey || shiftKey || Math.abs(deltaX) > Math.abs(deltaY)) return null;
  return deltaY * ([1, aLine, aScreen][deltaMode] ?? 1);
}

/** The push that reaches an end is over once the wheel is still for this long, in milliseconds. */
const newPush = 250;

type Line = {
  /** Where it is, or where it is already going. */
  at: number;
  end: number;
  /** How much the wheel asks for. */
  by: number;
  /** How long ago the wheel last did something for the line, in milliseconds. */
  quiet: number;
};

/** Where the wheel takes the line, or `null` if it is at its end and the wheel is for the page. */
export function wheelLeads({ at, end, by, quiet }: Line): number | null {
  // Browsers round where the line is.
  const isAtEnd = by > 0 ? at > end - 1 : at < 1;
  if (isAtEnd && quiet >= newPush) return null;
  return Math.max(0, Math.min(end, at + by));
}

/** Where the line is some seconds later, on its way to `goal`. */
export function nearer(at: number, goal: number, seconds: number): number {
  const next = goal + (at - goal) * Math.exp(-15 * seconds);
  return Math.abs(goal - next) < 1 ? goal : next;
}

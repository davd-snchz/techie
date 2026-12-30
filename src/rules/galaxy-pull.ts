import type { Spot } from './galaxy';

/** How a Star is pulled from its place, pushes the others and springs back. Its date never changes, nor does its place. */

/** The most that a Star can be pulled away from its place, before the screen makes it larger or smaller. */
export const longestThread = 190;

/** How far a Star is from its place, and how fast it goes, in pixels and seconds. One at rest has none. */
export type Pull = Spot & { vx: number; vy: number };

type Tied = { home: Spot; reach: number; pull: Pull | null };

/** The one in the hand, and where the hand takes it, from its place. */
type Held = { index: number; to: Spot };

/** What pulls a Star towards where it goes, and what slows it down: firmly in the hand, and softly on its own thread. */
const inTheHand = { pull: 900, drag: 55 };
const onItsThread = { pull: 130, drag: 16.5 };

/** Slower than the first, a Star only pushes the others aside. From there to the second, it hits them harder and harder. */
const hits = { from: 250, to: 900 };

/** In seconds. However slow the screen is, they move the same way, and none goes through another. */
const longestStep = 1 / 240;
/** After a pause, such as that of a slow screen, no more than this goes by. */
const mostSeconds = 0.05;

/** Up to this part of its thread, a Star is where the hand is. From there on, the thread resists. */
const slack = 0.7;
/** Two touch before the ends of their points do, which are thin. */
const body = 0.8;

/** Where each Star is some seconds later. Those that have arrived are at rest. */
export function swing(stars: readonly Tied[], held: Held | null, seconds: number, longest: number): (Pull | null)[] {
  const pulls = stars.map(({ pull }) => pull && { ...pull });
  if (held) pulls[held.index] ??= { x: 0, y: 0, vx: 0, vy: 0 };
  if (!pulls.some(Boolean)) return pulls;

  const goal = held && within(held.to, longest);
  const passed = Math.min(seconds, mostSeconds);
  const steps = Math.ceil(passed / longestStep);
  for (let step = 0; step < steps; step++) {
    for (const [index, pull] of pulls.entries()) if (pull) move(pull, index === held?.index ? goal : null, passed / steps);
    for (let one = 0; one < stars.length; one++) if (pulls[one]) hitAll(one, stars, pulls, held);
    for (const pull of pulls) if (pull) stop(pull, longest);
  }
  return pulls.map((pull, index) => (pull && index !== held?.index && Math.hypot(pull.x, pull.y) < 0.3 && Math.hypot(pull.vx, pull.vy) < 3 ? null : pull));
}

function move(pull: Pull, goal: Spot | null, seconds: number) {
  const { x, y } = goal ?? { x: 0, y: 0 };
  const by = goal ? inTheHand : onItsThread;
  pull.vx += ((x - pull.x) * by.pull - pull.vx * by.drag) * seconds;
  pull.vy += ((y - pull.y) * by.pull - pull.vy * by.drag) * seconds;
  pull.x += pull.vx * seconds;
  pull.y += pull.vy * seconds;
}

function hitAll(one: number, stars: readonly Tied[], pulls: (Pull | null)[], held: Held | null) {
  const a = stars[one]!;
  const from = pulls[one]!;
  for (let other = 0; other < stars.length; other++) {
    if (other === one) continue;
    const b = stars[other]!;
    const to = pulls[other];
    const touch = (a.reach + b.reach) * body;
    const across = b.home.x + (to?.x ?? 0) - a.home.x - from.x;
    const down = b.home.y + (to?.y ?? 0) - a.home.y - from.y;
    if (Math.abs(across) >= touch || Math.abs(down) >= touch) continue;
    const between = { x: b.home.x - a.home.x, y: b.home.y - a.home.y };
    // Each one would stop the other on its way back if they have changed sides, so they pass through.
    if (!held && across * between.x + down * between.y <= 0) continue;
    // Two places can be closer than what their Stars reach. Those two only touch when they are closer than at rest.
    const room = Math.min(touch, Math.hypot(between.x, between.y) * 0.9);
    const apart = Math.hypot(across, down) || 0.01;
    if (apart >= room) continue;
    const way = { x: across / apart, y: down / apart };
    const pushed = (pulls[other] ??= { x: 0, y: 0, vx: 0, vy: 0 });
    // The one in the hand does not give way. Between the others, the large ones move less.
    const mine = one === held?.index ? 0 : 1 / a.reach;
    const its = other === held?.index ? 0 : 1 / b.reach;
    const both = mine + its;
    shift(from, way, (-(room - apart) * mine) / both);
    shift(pushed, way, ((room - apart) * its) / both);
    const closing = (from.vx - pushed.vx) * way.x + (from.vy - pushed.vy) * way.y;
    if (closing <= 0) continue;
    const hard = Math.min(1, Math.max(0, (closing - hits.from) / (hits.to - hits.from)));
    const hit = (closing * (0.2 + 2.2 * hard)) / both;
    hurry(from, way, -hit * mine);
    hurry(pushed, way, hit * its);
  }
}

function shift(pull: Pull, way: Spot, by: number) {
  pull.x += way.x * by;
  pull.y += way.y * by;
}

function hurry(pull: Pull, way: Spot, by: number) {
  pull.vx += way.x * by;
  pull.vy += way.y * by;
}

/** At the end of its thread, a Star keeps only the speed that does not stretch it more. */
function stop(pull: Pull, longest: number) {
  const far = Math.hypot(pull.x, pull.y);
  if (far <= longest) return;
  const way = { x: pull.x / far, y: pull.y / far };
  const outwards = Math.max(0, pull.vx * way.x + pull.vy * way.y);
  pull.x = way.x * longest;
  pull.y = way.y * longest;
  hurry(pull, way, -outwards);
}

/** The hand can go as far as it wants, and the Star follows it less and less. */
function within(to: Spot, longest: number): Spot {
  const far = Math.hypot(to.x, to.y);
  const free = longest * slack;
  if (far <= free) return to;
  const left = longest - free;
  const reached = free + left * (1 - Math.exp(-(far - free) / left));
  return { x: (to.x / far) * reached, y: (to.y / far) * reached };
}

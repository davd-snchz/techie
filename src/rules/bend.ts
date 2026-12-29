import { slant, speaking, type Spike } from './spikes';

/** How a spike bends in the hand, like grass, and how it comes back. */

type Standing = Pick<Spike<unknown>, 'x' | 'side' | 'length'>;

/** How far the tip of a spike is from its place, sideways, and how fast it goes, in pixels and seconds. */
type Bend = { by: number; speed: number };

/** Only those that are not at rest. */
export type Bends<One extends Standing> = ReadonlyMap<One, Bend>;

/** Whether a spike pointed at this far from the line is taken by its tip. Nearer the line, the hand moves the line. */
export const isTip = ({ length }: Pick<Standing, 'length'>, away: number): boolean => away > length * 0.6;

const pieces = 12;

/** From its base to its tip: it leaves the line as it stood, and bends on its way up. A straight one is two points. */
export function bentLine(length: number, by: number): { x: number; up: number }[] {
  const whole = length * Math.hypot(1, slant);
  const x = length * slant + within(length, by);
  const up = by === 0 ? length : Math.sqrt(whole * whole - x * x) * (1 - 0.14 * Math.min(1, Math.abs(by) / whole) ** 2);
  const last = by === 0 ? 1 : pieces;
  return Array.from({ length: last + 1 }, (_, piece) => {
    const along = piece / last;
    const asItStood = along * (1 - along) * length;
    return { x: asItStood * slant + along * along * x, up: asItStood + along * along * up };
  });
}

/** What is left between one and the next that it pushes. */
const gap = 9;

/** Where each one goes when the tip of the one in the hand, which speaks, is moved: it, and the neighbours it reaches. */
export function pulled<One extends Standing>(held: One, by: number, spikes: readonly One[]): Map<One, number> {
  const bend = within(speaking.length, by);
  const goals = new Map([[held, bend]]);
  const way = Math.sign(bend);
  const ahead = spikes
    .filter((one) => one !== held && one.side === held.side && (one.x - held.x) * way > 0)
    .sort((one, other) => (one.x - other.x) * way);
  const inHand = { x: held.x, line: bentLine(speaking.length, bend) };
  let before = inHand;
  for (const one of ahead) {
    const push = Math.max(howMuch(one, inHand, way), howMuch(one, before, way));
    // Bent as much as the one in the hand, for its length, it is already out of its way.
    const goal = way * Math.min(push, (Math.abs(bend) * one.length) / speaking.length);
    if (push > 0) goals.set(one, goal);
    before = { x: one.x, line: bentLine(one.length, push > 0 ? goal : 0) };
  }
  return goals;
}

/** How much the tip of one has to bend for another, bent towards it, to be clear of it at every height that both have. */
function howMuch(one: Standing, other: { x: number; line: ReturnType<typeof bentLine> }, way: number): number {
  const apart = Math.abs(one.x - other.x);
  // Those that already stood closer stay as close.
  const room = Math.min(apart, gap);
  return Math.max(
    0,
    ...other.line
      .filter(({ up }) => up > 0.2 * one.length && up <= one.length)
      .map(({ x, up }) => (room - apart + way * (x - up * slant)) * (one.length / up) ** 2),
  );
}

/** What pulls a spike towards where it goes, and what slows it down: firmly in the hand, softly on its own. */
const [inTheHand, onItsOwn] = [
  { pull: 900, drag: 55 },
  { pull: 150, drag: 15 },
];
/** In seconds. However slow the screen is, the sway is the same one. */
const longestStep = 1 / 480;

/** The bends some seconds later. Those with no goal go back to rest. When nothing moves, it gives back the same ones. */
export function sway<One extends Standing>(bends: Bends<One>, goals: ReadonlyMap<One, number>, seconds: number, held?: One): Bends<One> {
  const passed = Math.min(seconds, 0.05);
  const steps = Math.ceil(passed / longestStep);
  const step = passed / steps;
  const after = new Map<One, Bend>();
  let moves = false;
  for (const one of new Set([...bends.keys(), ...goals.keys()])) {
    const before = bends.get(one) ?? { by: 0, speed: 0 };
    const goal = goals.get(one) ?? 0;
    if (before.by === goal && before.speed === 0) {
      after.set(one, before);
      continue;
    }
    moves = true;
    let { by, speed } = before;
    const { pull, drag } = one === held ? inTheHand : onItsOwn;
    for (let done = 0; done < steps; done++) {
      speed += ((goal - by) * pull - speed * drag) * step;
      by += speed * step;
    }
    const arrived = Math.abs(goal - by) < 0.3 && Math.abs(speed) < 3;
    if (!arrived) after.set(one, { by, speed });
    else if (goal !== 0) after.set(one, { by: goal, speed: 0 });
  }
  return moves ? after : bends;
}

/** No spike goes as far as to lie on the line. */
function within(length: number, by: number): number {
  const most = 0.94 * length * Math.hypot(1, slant);
  return Math.max(-most, Math.min(most, length * slant + by)) - length * slant;
}

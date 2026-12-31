import { expect, test } from 'vitest';
import { bentLine, isTip, pulled, sway, type Bends } from './bend';
import { slant, speaking } from './spikes';

type Side = 'up' | 'down';
const spike = (x: number, side: Side = 'up', length = 100) => ({ x, side, length });
type Given = ReturnType<typeof spike>;

const tipOf = (length: number, by: number) => bentLine(length, by).at(-1)!;
/** Where it is at a height, from its own base. */
function at(height: number, length: number, by: number): number {
  const line = bentLine(length, by);
  const above = line.findIndex(({ up }) => up >= height);
  const [from, to] = [line[above - 1]!, line[above]!];
  return from.x + ((to.x - from.x) * (height - from.up)) / (to.up - from.up);
}

/** What happens in some seconds after taking one, at so many frames a second. */
function after(seconds: number, frames: number, begin: Bends<Given>, goals: ReadonlyMap<Given, number>, held?: Given) {
  const seen = [begin];
  for (let frame = 0; frame < seconds * frames; frame++) seen.push(sway(seen.at(-1)!, goals, 1 / frames, held));
  return seen;
}

test('a spike at rest is straight, along its slant', () => {
  for (const { x, up } of bentLine(100, 0)) expect(x).toBeCloseTo(up * slant);
  expect(tipOf(100, 0)).toEqual({ x: 20, up: 100 });
});

test('a bent spike keeps its base, its tip goes with the hand and comes down, and it never lies on the line', () => {
  const [right, left] = [bentLine(140, 60), bentLine(140, -60)];
  for (const line of [right, left]) expect(line[0]).toEqual({ x: 0, up: 0 });
  expect(right.at(-1)!.x).toBeCloseTo(28 + 60);
  expect(left.at(-1)!.x).toBeCloseTo(28 - 60);
  expect(right.at(-1)!.up).toBeLessThan(140);

  for (const far of [5000, -5000]) {
    const { x, up } = tipOf(140, far);
    expect(Math.abs(x)).toBeLessThan(145);
    expect(up).toBeGreaterThan(20);
  }
});

test('it is taken by its tip, and not by its base', () => {
  expect(isTip(spike(0), 95)).toBe(true);
  // The one that speaks is longer, and is taken there too.
  expect(isTip(spike(0), 140)).toBe(true);
  expect(isTip(spike(0), 50)).toBe(false);
  expect(isTip(spike(0), 5)).toBe(false);
});

test('it moves its neighbours aside, and only those that it reaches', () => {
  const held = spike(500);
  const [before, next, second, far, below] = [spike(490), spike(510), spike(520), spike(900), spike(510, 'down')];
  const all = [before, held, next, second, far, below];

  const goals = pulled(held, 70, all);
  expect([...goals.keys()]).toEqual([held, next, second]);
  // At no height is the one in the hand past them.
  for (const [by, heights] of [[20, [30, 60, 90]], [70, [20, 40, 60]], [300, [10, 20, 28]]] as const) {
    const moved = pulled(held, by, all);
    for (const one of [next, second]) {
      for (const height of heights) {
        expect(one.x + at(height, one.length, moved.get(one) ?? 0)).toBeGreaterThan(held.x + at(height, speaking.length, by));
      }
    }
  }

  const toTheLeft = pulled(held, -70, all);
  expect([...toTheLeft.keys()]).toEqual([held, before]);
  expect(toTheLeft.get(before)).toBeLessThan(0);
});

test('in a crowd, none of those that it moves crosses the next one', () => {
  const crowd = Array.from({ length: 6 }, (_, index) => spike(500 + index * 17));
  for (const by of [40, 80, 100, -40, -80, -100]) {
    const held = by > 0 ? crowd[0]! : crowd.at(-1)!;
    const moved = pulled(held, by, crowd);
    const drawn = crowd.map((one) => ({ one, length: one === held ? speaking.length : one.length, by: moved.get(one) ?? 0 }));
    drawn.slice(1).forEach((next, index) => {
      const before = drawn[index]!;
      const both = Math.min(tipOf(next.length, next.by).up, tipOf(before.length, before.by).up);
      for (let height = 5; height < both; height += 5) {
        expect(next.one.x + at(height, next.length, next.by)).toBeGreaterThan(before.one.x + at(height, before.length, before.by));
      }
    });
  }
});

test('taking it without bending it moves nobody, however close they are', () => {
  const held = spike(500);
  expect([...pulled(held, 0, [held, spike(502), spike(498), spike(504)])]).toEqual([[held, 0]]);
});

test('it always gets to where the hand can take it, however far the hand goes', () => {
  const held = spike(0);
  const seen = after(1, 60, new Map(), pulled(held, 5000, [held]), held);
  expect(sway(seen.at(-1)!, pulled(held, 5000, [held]), 1 / 60, held)).toBe(seen.at(-1));
  expect(seen.at(-1)!.get(held)!.at).toBeLessThan(140);
});

test('it follows the hand, and once there nothing changes any more', () => {
  const held = spike(0);
  const goals = new Map([[held, 60]]);
  const seen = after(1, 60, new Map(), goals, held);
  expect(seen[9]!.get(held)!.at).toBeGreaterThan(48);
  expect(seen.at(-1)!.get(held)).toEqual({ at: 60, speed: 0 });
  expect(sway(seen.at(-1)!, goals, 1 / 60, held)).toBe(seen.at(-1));
});

test('on letting go it comes back with one soft sway, and then it is at rest', () => {
  const one = spike(0);
  for (const frames of [30, 60, 144]) {
    const path = after(2, frames, new Map([[one, { at: 80, speed: 0 }]]), new Map()).map((bends) => bends.get(one)?.at ?? 0);
    const beyond = Math.min(...path);
    expect(beyond).toBeLessThan(-2);
    expect(beyond).toBeGreaterThan(-16);
    // It passes its place once. What comes after cannot be seen.
    expect(Math.max(...path.slice(path.indexOf(beyond)))).toBeLessThan(1);
    expect(path[Math.round(1.2 * frames)]).toBe(0);
  }
  expect(after(2, 60, new Map([[one, { at: 80, speed: 0 }]]), new Map()).at(-1)!.size).toBe(0);
});

test('a page that was stopped for a while does not throw it out of place', () => {
  const one = spike(0);
  const [, next] = after(60, 1 / 60, new Map([[one, { at: 80, speed: 0 }]]), new Map());
  expect(Math.abs(next!.get(one)?.at ?? 0)).toBeLessThanOrEqual(80);
});

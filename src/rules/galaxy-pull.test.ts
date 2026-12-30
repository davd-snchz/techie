import { expect, test } from 'vitest';
import type { Spot } from './galaxy';
import { longestThread as longest, swing, type Pull } from './galaxy-pull';

type Star = { home: Spot; reach: number; pull: Pull | null };
const star = (x: number, y = 0, reach = 12): Star => ({ home: { x, y }, reach, pull: null });

/** Lives through some seconds, with the first one in the hand if there is a place to pull it to. */
function live(stars: Star[], seconds: number, to: ((passed: number) => Spot) | null, frames = 60, collide = true) {
  const seen: Star[][] = [stars];
  for (let frame = 1; frame <= seconds * frames; frame++) {
    const last = seen.at(-1)!;
    const pulls = swing(last, to && { index: 0, to: to(frame / frames) }, 1 / frames, longest, collide);
    seen.push(last.map((each, index) => ({ ...each, pull: pulls[index]! })));
  }
  return seen;
}

const at = ({ home, pull }: Star): Spot => ({ x: home.x + (pull?.x ?? 0), y: home.y + (pull?.y ?? 0) });
const apart = (one: Star, other: Star) => Math.hypot(at(one).x - at(other).x, at(one).y - at(other).y);
const away = ({ pull }: Star) => (pull ? Math.hypot(pull.x, pull.y) : 0);

test('a Star goes with the hand, and its thread has a longest length', () => {
  const near = live([star(0)], 1, () => ({ x: 60, y: 80 })).at(-1)![0]!;
  expect(at(near).x).toBeCloseTo(60, 0);
  expect(at(near).y).toBeCloseTo(80, 0);

  const far = live([star(0)], 1, () => ({ x: 3000, y: 4000 }));
  expect(Math.max(...far.map(([one]) => away(one!)))).toBeLessThanOrEqual(longest + 0.001);
  expect(away(far.at(-1)![0]!)).toBeGreaterThan(longest * 0.9);
  // Towards the hand all the same.
  expect(at(far.at(-1)![0]!).y / at(far.at(-1)![0]!).x).toBeCloseTo(4 / 3);
});

test.each([30, 60, 144])('on letting go it comes back to its place, with one soft bounce at most, at %i frames a second', (frames) => {
  const pulled = live([star(0)], 1, () => ({ x: 120, y: 0 }), frames).at(-1)!;
  const back = live(pulled, 2, null, frames);
  expect(back.at(-1)![0]!.pull).toBeNull();
  const beyond = Math.min(...back.map(([one]) => at(one!).x));
  expect(beyond).toBeLessThan(-0.5);
  expect(beyond).toBeGreaterThan(-20);
  // After the bounce it does not go past its place again by more than a pixel.
  const after = back.slice(back.findIndex(([one]) => at(one!).x === beyond));
  expect(Math.max(...after.map(([one]) => at(one!).x))).toBeLessThan(1);
});

test('one that is pulled pushes the others aside, and those out of its way stay still', () => {
  const stars = [star(0), star(60), star(60, 200)];
  const seen = live(stars, 1, (passed) => ({ x: Math.min(50, passed * 60), y: 0 }));
  const [held, pushed, far] = seen.at(-1)! as [Star, Star, Star];
  expect(at(held).x).toBeCloseTo(50, 0);
  expect(at(pushed).x).toBeGreaterThan(65);
  expect(apart(held, pushed)).toBeGreaterThan(12);
  expect(far.pull).toBeNull();

  expect(live(seen.at(-1)!, 3, null).at(-1)!.map(({ pull }) => pull)).toEqual([null, null, null]);
});

test('if it goes fast it hits them, and they go further than when it only leans on them', () => {
  // The hand goes by both times, a little to one side.
  const furthest = (speed: number) => Math.max(...live([star(0), star(80, 12)], 2, (passed) => ({ x: Math.min(130, passed * speed), y: 0 })).map(([, other]) => away(other!)));
  expect(furthest(1500)).toBeGreaterThan(furthest(80) * 1.3);
  expect(furthest(1500)).toBeLessThan(longest);
});

test('two that are closer than what they reach do not move each other until one is pulled', () => {
  expect(swing([star(0), star(9)], null, 1 / 60, longest)).toEqual([null, null]);
  const back = live(live([star(0), star(9)], 0.5, () => ({ x: -90, y: 0 })).at(-1)!, 3, null).at(-1)!;
  expect(back.map(({ pull }) => pull)).toEqual([null, null]);
});

test('with many of them close together nothing is ever thrown out, however slow the screen is', () => {
  const crowd = [star(0), ...Array.from({ length: 60 }, (_, index) => star(20 + (index % 10) * 14, Math.floor(index / 10) * 14 - 35))];
  const seen = live(crowd, 2, (passed) => ({ x: 150 * Math.sin(passed * 9), y: 40 * Math.cos(passed * 7) }), 20);
  expect(Math.max(...seen.flat().map(away))).toBeLessThanOrEqual(longest + 0.001);
  expect(live(seen.at(-1)!, 5, null, 20).at(-1)!.every(({ pull }) => pull === null)).toBe(true);
});

test('without the collisions it still goes with the hand and comes back, and the others stay in their places', () => {
  const pulled = live([star(0), star(30)], 1, () => ({ x: 30, y: 0 }), 60, false).at(-1)! as [Star, Star];
  expect(at(pulled[0]).x).toBeCloseTo(30, 0);
  expect(pulled[1].pull).toBeNull();
  // One that was pushed when they were dropped goes back too.
  const back = live([pulled[0], { ...star(30), pull: { x: 8, y: 0, vx: 0, vy: 0 } }], 2, null, 60, false).at(-1)!;
  expect(back.map(({ pull }) => pull)).toEqual([null, null]);
});

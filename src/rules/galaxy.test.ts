import { expect, test } from 'vitest';
import { armOf, arms, closer, distance, movedApart, nearest, periods, radiusOf, spotOn, type Arm } from './galaxy';
import { categories } from './opportunity';

test.each([
  [0, 9, 0],
  [9, 9, 1],
  // (2/3)³ and 2³.
  [16, 81, 8 / 27],
  [144, 9, 8],
])('%i days left, when %i fit, are at %d of the way to the edge', (daysLeft, daysThatFit, expected) => {
  expect(distance(daysLeft, daysThatFit)).toBeCloseTo(expected, 10);
});

test('each Category is on its Arm, and without one it goes with "other"', () => {
  expect(categories.map((category) => [category, armOf(category)])).toEqual([
    ['scholarship', 'study'],
    ['internship', 'work'],
    ['job', 'work'],
    ['hackathon', 'compete'],
    ['course', 'study'],
    ['talk', 'meet'],
    ['meetup', 'meet'],
    ['other', 'compete'],
  ]);
  expect(armOf(null)).toBe('compete');
});

const length = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y);

test('an Arm is a golden curve, which turns a quarter each time it is φ times further, and the four are a quarter apart', () => {
  const golden = (1 + Math.sqrt(5)) / 2;
  const [near, far] = [spotOn('study', 100), spotOn('study', 100 * golden)];
  expect(length(near)).toBeCloseTo(100);
  expect(length(far)).toBeCloseTo(100 * golden);
  // A quarter of a turn, clockwise on a screen, where y goes down.
  expect(far.x / golden).toBeCloseTo(-near.y);
  expect(far.y / golden).toBeCloseTo(near.x);

  for (const [index, arm] of arms.entries()) {
    const [here, next] = [spotOn(arm, 200), spotOn(arms[(index + 1) % 4]!, 200)];
    expect(next.x).toBeCloseTo(-here.y);
    expect(next.y).toBeCloseTo(here.x);
  }
});

const { week, month, year } = periods;

const star = (arm: Arm, daysLeft: number, reach = 10) => ({ arm, daysLeft, reach });

/** The least that is left between two of them, in what both reach. Below 1 their points cross, and below 0.4 they touch. */
function closest(stars: ReturnType<typeof star>[], daysThatFit: number) {
  const pushes = movedApart(stars, daysThatFit);
  const spots = stars.map(({ arm, daysLeft }, index) => spotOn(arm, radiusOf(daysLeft, daysThatFit) + pushes[index]!));
  let least = Infinity;
  for (const [one, a] of spots.entries())
    for (let other = 0; other < one; other++) {
      const b = spots[other]!;
      least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y) / (stars[one]!.reach + stars[other]!.reach));
    }
  return least;
}

test('what is today is next to the Black Hole, never inside', () => {
  expect(radiusOf(0, week)).toBe(nearest);
});

test('a Star with room around it stays in its place', () => {
  expect(movedApart([star('study', 2), star('study', 6), star('meet', 2)], week)).toEqual([0, 0, 0]);
});

test('of two that would touch, the one that speaks first stays and the other moves outwards', () => {
  const [first, second] = movedApart([star('study', 3), star('study', 3)], week);
  expect(first).toBe(0);
  expect(second).toBeGreaterThan(0);
  expect(closest([star('study', 3), star('study', 3)], week)).toBeGreaterThanOrEqual(0.8);
});

test('a dozen on the same day and the same Arm do not touch', () => {
  expect(closest(Array.from({ length: 12 }, () => star('compete', 4)), week)).toBeGreaterThanOrEqual(0.4);
});

test('two hundred spread over a year do not touch, in any period, and in a week or a month they hardly move', () => {
  // Every Arm holds fifty, two of them on the same day.
  const many = Array.from({ length: 200 }, (_, index) => star(arms[index % 4]!, Math.floor(index / 8) * 15, 30));
  for (const period of [week, month, year]) expect(closest(many, period)).toBeGreaterThanOrEqual(0.4);
  expect(Math.max(...movedApart(many, week))).toBeLessThan(50);
  expect(Math.max(...movedApart(many, month))).toBeLessThan(50);
});

test('the other dates of one that is selected give way to the Stars that are already there', () => {
  // It has been moved to where a date of 5 days would be.
  const there = { ...star('study', 4), push: radiusOf(5, week) - radiusOf(4, week) };
  const [push] = movedApart([star('study', 5)], week, [there]);
  const [one, other] = [spotOn('study', radiusOf(5, week) + push!), spotOn('study', radiusOf(5, week))];
  expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThanOrEqual(0.8 * 20);
  expect(movedApart([star('study', 5)], week, [{ ...there, arm: 'meet' }])).toEqual([0]);
});

test('with no room for all of them, each one is still not far from its place', () => {
  const pushes = movedApart(Array.from({ length: 200 }, () => star('work', 3)), week);
  expect(Math.max(...pushes)).toBeLessThanOrEqual(160);
});

test('coming twice as close puts everything twice as far from the Black Hole', () => {
  expect(distance(5, closer(100, 2))).toBeCloseTo(2 * distance(5, 100));
  expect(closer(closer(100, 1.5), 1 / 1.5)).toBeCloseTo(100);
});

test('from further away than a year, where a selected Star may take it, it comes closer little by little', () => {
  expect(closer(3 * year, 1 / 2)).toBe(3 * year);
  expect(distance(5, closer(3 * year, 1.5))).toBeCloseTo(1.5 * distance(5, 3 * year));
});

test('the zoom goes from a week to a year', () => {
  expect(closer(week, 3)).toBe(week);
  expect(closer(year, 1 / 3)).toBe(year);
});

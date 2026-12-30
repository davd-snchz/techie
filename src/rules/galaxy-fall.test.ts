import { expect, test } from 'vitest';
import { hole } from './galaxy';
import { bezier, fallAt, waitOf } from './galaxy-fall';

test('a curve of CSS says how far something is at each moment', () => {
  const linear = bezier([0.25, 0.25, 0.75, 0.75]);
  expect(linear(0.3)).toBeCloseTo(0.3, 4);

  const fall = bezier([0.7, 0, 1, 0.5]);
  expect([fall(-1), fall(0), fall(1), fall(2)]).toEqual([0, 0, 1, 1]);
  // Worked out by hand, in the middle of the curve.
  expect(fall(0.7625)).toBeCloseTo(0.3125, 4);
});

test('a Star falls from its place into the Black Hole, stretched on the way, and nothing is left of it', () => {
  expect(fallAt(200, 0)).toEqual({ radius: 200, long: 1, wide: 1 });

  const middle = fallAt(200, 0.5);
  expect(middle.radius).toBeLessThan(200);
  expect(middle.long).toBeGreaterThan(1);
  expect(middle.wide).toBeLessThan(1);

  const end = fallAt(200, 1);
  expect(end.radius).toBeLessThan(hole);
  expect(end.long).toBeCloseTo(0);
  expect(end.wide).toBeCloseTo(0);
});

test('several fall one after another, and many do not take longer than a few', () => {
  expect([0, 1, 2].map((index) => waitOf(index, 3))).toEqual([0, 0.25, 0.5]);
  expect(waitOf(199, 200)).toBeLessThanOrEqual(2);
  expect(waitOf(100, 200)).toBeGreaterThan(waitOf(99, 200));
});

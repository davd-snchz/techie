import { expect, test } from 'vitest';
import { dragged, turnSpeed } from './galaxy-turn';

const aTurn = 2 * Math.PI;

test('it turns once in the minutes that were chosen, and at a seventh of that while someone looks at a Star', () => {
  expect(turnSpeed(2, false) * 120).toBeCloseTo(aTurn);
  expect(turnSpeed(10, false) * 600).toBeCloseTo(aTurn);
  expect(turnSpeed(2, true) * 7 * 120).toBeCloseTo(aTurn);
});

test('what is near goes with the hand: to the right it turns one way, and to the left the other', () => {
  const from = { turned: 1, slant: 1 };
  // On a screen, where y goes down, what is near is at a quarter of a turn, and goes to the right by turning back.
  expect(dragged(from, 100, 0).turned).toBeLessThan(1);
  expect(dragged(from, -100, 0).turned).toBeGreaterThan(1);
  expect(dragged(from, 100, 0).slant).toBe(1);
});

test('down it is seen more from above, and up more from its side, but never quite from either', () => {
  const from = { turned: 1, slant: 1 };
  expect(dragged(from, 0, 50).slant).toBeLessThan(1);
  expect(dragged(from, 0, -50).slant).toBeGreaterThan(1);
  expect(dragged(from, 0, 50).turned).toBe(1);
  expect(dragged(from, 0, 9000).slant).toBeGreaterThan(0);
  expect(dragged(from, 0, -9000).slant).toBeLessThan(Math.PI / 2 - 0.1);
});

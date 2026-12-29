import { expect, test } from 'vitest';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { contrast, faded } from './contrast';

const { paper, ink, muted, edge, 'muted-on-ink': mutedOnInk, 'edge-on-ink': edgeOnInk } = tokens.color;
const grey = (level: number) => `#${level.toString(16).padStart(2, '0').repeat(3)}`;
const [black, white] = [grey(0), grey(255)];

test.each([
  [black, white, 21],
  [white, white, 1],
  // The lightest grey that still passes on white, as WCAG explains it.
  [grey(0x76), white, 4.54],
])('%s on %s has a contrast of %d', (one, other, expected) => {
  expect(contrast(one, other)).toBeCloseTo(expected, 2);
  expect(contrast(other, one)).toBeCloseTo(expected, 2);
});

test.each([
  ['by day', paper.$value, [ink.$value, muted.$value, edge.$value]],
  ['at night', ink.$value, [paper.$value, mutedOnInk.$value, edgeOnInk.$value]],
])('what fades %s is quieter, but keeps 3:1 for shapes and 4.5:1 for words', (_, ground, colours) => {
  for (const colour of colours)
    for (const least of [3, 4.5]) {
      const quiet = contrast(faded(colour, ground, least), ground);
      expect(quiet).toBeGreaterThanOrEqual(least);
      expect(quiet).toBeLessThan(least + 0.2);
      expect(quiet).toBeLessThanOrEqual(contrast(colour, ground));
    }
});

test('what is already too quiet stays as it is', () => {
  expect(faded(grey(0xee), white, 3)).toBe(grey(0xee));
});

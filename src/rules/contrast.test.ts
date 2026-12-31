import { describe, expect, test } from 'vitest';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { contrast, faded, fadedOn } from './contrast';

const { paper, white: page, soft, ink, muted, edge, 'muted-on-ink': mutedOnInk, 'edge-on-ink': edgeOnInk } = tokens.color;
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
  ['by day', page.$value, [ink.$value, muted.$value, edge.$value]],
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

describe('what steps back while something else is selected', () => {
  test.each([
    ['by day', page.$value, { text: ink.$value, muted: muted.$value, urgent: edge.$value }],
    ['at night', ink.$value, { text: paper.$value, muted: mutedOnInk.$value, urgent: edgeOnInk.$value }],
  ])('keeps 3:1 for shapes and 4.5:1 for words %s, and the red is still red', (_, ground, colours) => {
    const { shape, words } = fadedOn(ground, colours);
    for (const colour of Object.values(shape)) expect(contrast(colour, ground)).toBeGreaterThanOrEqual(3);
    for (const colour of Object.values(words)) expect(contrast(colour, ground)).toBeGreaterThanOrEqual(4.5);
    for (const { urgent } of [shape, words]) {
      const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(urgent.slice(at, at + 2), 16)) as [number, number, number];
      expect(red - Math.max(green, blue)).toBeGreaterThan(80);
    }
  });
});

test('every text and the red can be read on the soft surface by day', () => {
  for (const colour of [ink, muted, edge]) expect(contrast(colour.$value, soft.$value)).toBeGreaterThanOrEqual(4.5);
});

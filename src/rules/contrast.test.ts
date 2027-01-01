import { describe, expect, test } from 'vitest';
import tokens from '../../brand/tokens.json' with { type: 'json' };
import { tokensCss } from '../brand/tokens';
import { contrast, faded } from './contrast';

const { paper, white: page, ink, muted, edge, 'muted-on-ink': mutedOnInk, 'edge-on-ink': edgeOnInk } = tokens.color;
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

/** The roles of a surface, as every view gets them. */
function rolesOf(surface: string): Record<string, string> {
  const [, inside] = new RegExp(`\\[data-surface="${surface}"\\]\\{([^}]*)\\}`).exec(tokensCss)!;
  return Object.fromEntries(inside!.split(';').map((one) => one.split(':') as [string, string]));
}

describe.each(['day', 'night'])('by %s', (surface) => {
  const roles = rolesOf(surface);
  const role = (name: string) => roles[`--role-${name}`]!;

  test.each(['bg', 'softer'])('what steps back keeps 3:1 for shapes and 4.5:1 for words on "%s", and the red is still red', (ground) => {
    for (const [kind, least] of [['shape', 3], ['words', 4.5]] as const) {
      for (const name of ['text', 'text-muted', 'urgent']) {
        const quiet = role(`faded-${kind}-${name}`);
        expect(contrast(quiet, role(ground))).toBeGreaterThanOrEqual(least);
        expect(contrast(quiet, role(ground))).toBeLessThan(contrast(role(name), role(ground)));
      }
      const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(role(`faded-${kind}-urgent`).slice(at, at + 2), 16)) as [number, number, number];
      expect(red - Math.max(green, blue)).toBeGreaterThan(80);
    }
  });

  test.each(['soft', 'softer'])('every text and the red can be read on "%s"', (ground) => {
    for (const name of ['text', 'text-muted', 'urgent']) expect(contrast(role(name), role(ground))).toBeGreaterThanOrEqual(4.5);
  });

  test('"softer" is between the background and "soft"', () => {
    const from = (name: string) => contrast(role(name), role('bg'));
    expect(from('softer')).toBeGreaterThan(1.04);
    expect(from('softer')).toBeLessThan(from('soft'));
  });
});

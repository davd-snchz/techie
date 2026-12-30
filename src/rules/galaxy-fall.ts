import { hole } from './galaxy';

/** How far something is, from 0 to 1, at each moment of its time, from 0 to 1. */
export type Easing = (time: number) => number;

/** The same as `cubic-bezier()` of CSS, for what is drawn on a canvas. */
export function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]): Easing {
  const at = (one: number, other: number, along: number) => 3 * (1 - along) ** 2 * along * one + 3 * (1 - along) * along ** 2 * other + along ** 3;
  return (time) => {
    if (time <= 0) return 0;
    if (time >= 1) return 1;
    // `x` only grows along the curve, so halving finds where it is.
    let [low, high] = [0, 1];
    for (let tries = 0; tries < 24; tries++) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < time) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

/** It falls to here, well inside the Black Hole. */
const bottom = hole / 4;

/**
 * A Star that the Black Hole swallows, once it has fallen a part of its way, from 0 to 1: how far it is from the
 * centre along its Arm, and how much longer towards the centre, and wider, it is than at rest.
 */
export function fallAt(from: number, fallen: number): { radius: number; long: number; wide: number } {
  const left = 1 - fallen ** 3;
  return {
    radius: from + (bottom - from) * fallen,
    long: (1 + 2 * Math.sin(Math.PI * fallen)) * left,
    wide: (1 - 0.7 * fallen) * left,
  };
}

const apart = 0.25;
const longestWait = 2;

/** How long each one waits for those before it, in times of what one takes to fall. */
export const waitOf = (index: number, count: number): number => index * Math.min(apart, longestWait / count);

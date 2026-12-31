import { expect, test } from 'vitest';
import { follow, isGoingUp, type Place } from './heading';

/** Whether it is going up after each of these moves, one after another. */
function alongTheWay(moves: [x: number, y: number][]) {
  let place: Place = { x: 500, y: 500 };
  let behind = place;
  return moves.map(([x, y]) => {
    place = { x: place.x + x, y: place.y + y };
    behind = follow(behind, place);
    return isGoingUp(behind, place);
  });
}
const times = (howMany: number, ...moves: [number, number][]) => Array.from({ length: howMany }, () => moves).flat();
/** Without the first ones, too short to tell. */
const onceClear = (moves: [number, number][]) => new Set(alongTheWay(moves).slice(12));

test('straight up is up, as slow or as quick as it is', () => {
  expect(onceClear(times(30, [0, -1]))).toEqual(new Set([true]));
  expect(alongTheWay([[0, -80]])).toEqual([true]);
});

test('up and a little to a side is up too', () => {
  expect(onceClear(times(20, [2, -3]))).toEqual(new Set([true]));
  expect(onceClear(times(20, [-2, -3]))).toEqual(new Set([true]));
});

test('along the line and down are not', () => {
  expect(new Set(alongTheWay(times(30, [2, 0])))).toEqual(new Set([false]));
  expect(new Set(alongTheWay(times(30, [-3, -1])))).toEqual(new Set([false]));
  expect(new Set(alongTheWay(times(30, [0, 2])))).toEqual(new Set([false]));
});

test('a hand that trembles changes neither', () => {
  expect(onceClear(times(20, [2, -1], [-2, -1], [-2, -1], [2, -1]))).toEqual(new Set([true]));
  expect(new Set(alongTheWay(times(20, [1, -2], [1, 2], [1, 2], [1, -2])))).toEqual(new Set([false]));
});

test('trembling in one place goes nowhere', () => {
  expect(new Set(alongTheWay(times(30, [1, -2], [-1, 2])))).toEqual(new Set([false]));
});

test('turning to a side, or back down, is noticed soon', () => {
  const up = times(30, [0, -2]);
  expect(alongTheWay([...up, ...times(8, [2, 0])]).at(-1)).toBe(false);
  expect(alongTheWay([...up, ...times(5, [0, 2])]).at(-1)).toBe(false);
  expect(alongTheWay([...times(30, [2, 0]), ...times(8, [0, -2])]).at(-1)).toBe(true);
});

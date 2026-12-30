import { expect, test } from 'vitest';
import { nothingYet, tallied, type Tally } from './frame-tally';

const seconds = (long: number, rate: number): number[] => Array.from({ length: long * rate }, () => 1000 / rate);
const after = (frames: number[]): Tally => frames.reduce(tallied, nothingYet);

test('it says how many frames there were in the last second, in the slowest one, and in all of them', () => {
  const { last, lowest, usual } = after([...seconds(3, 60), ...seconds(1, 30), ...seconds(4, 60)]);
  expect(last).toBeCloseTo(60);
  expect(lowest).toBeCloseTo(30);
  expect(usual).toBeCloseTo((7 * 60 + 30) / 8);
});

test('until a whole second goes by it says nothing', () => {
  expect(after(seconds(1, 60).slice(0, 40))).toMatchObject({ last: null, lowest: null, usual: null });
});

test('one long frame counts in its second, and is kept', () => {
  const { lowest, longest } = after([...seconds(2, 60), 500, ...seconds(2, 60)]);
  expect(longest).toBe(500);
  expect(lowest).toBeLessThan(35);
});

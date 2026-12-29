import { expect, test } from 'vitest';
import { armOf, distance } from './galaxy';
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

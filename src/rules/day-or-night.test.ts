import { expect, test } from 'vitest';
import { surfaceOf } from './day-or-night';

test('by view, each view has its own', () => {
  expect(surfaceOf('by-view', 'day')).toBe('day');
  expect(surfaceOf('by-view', 'night')).toBe('night');
});

test('Day and Night are for every view', () => {
  expect(surfaceOf('day', 'night')).toBe('day');
  expect(surfaceOf('night', 'day')).toBe('night');
});

import { expect, test } from 'vitest';
import { unusedAt, warningDueAt } from './unused-account';

const at = (moment: string) => new Date(moment);

test('an account is unused when its last use was 24 months ago or more', () => {
  expect(unusedAt(at('2029-03-06T20:00:00Z'))).toEqual(at('2027-03-06T20:00:00Z'));
});

test('29 February never makes the 24 months shorter', () => {
  // Two years before this day there is no such day. A use on 1 March 2026 still has one day left.
  expect(unusedAt(at('2028-02-29T10:00:00Z'))).toEqual(at('2026-02-28T10:00:00Z'));
  expect(unusedAt(at('2030-02-28T10:00:00Z'))).toEqual(at('2028-02-28T10:00:00Z'));
  expect(unusedAt(at('2030-03-01T10:00:00Z'))).toEqual(at('2028-03-01T10:00:00Z'));
});

test('the warning is due 30 days before, counted from that day', () => {
  expect(warningDueAt(at('2029-02-04T20:00:00Z'))).toEqual(at('2027-03-06T20:00:00Z'));
});

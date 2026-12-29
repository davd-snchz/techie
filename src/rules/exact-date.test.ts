import { expect, test } from 'vitest';
import { compareDates } from './exact-date';

const madrid = 'Europe/Madrid';
const newYorkNight = { date: '2027-03-10', time: '20:00', timeZone: 'America/New_York' };

test('two dates with a time are compared as moments, wherever they are', () => {
  // Both are 01:00 in UTC.
  expect(compareDates(newYorkNight, { date: '2027-03-11', time: '02:00', timeZone: madrid }, madrid)).toBe(0);
  expect(compareDates(newYorkNight, { date: '2027-03-11', time: '02:01', timeZone: madrid }, madrid)).toBeLessThan(0);
  expect(compareDates(newYorkNight, { date: '2027-03-11', time: '01:59', timeZone: madrid }, madrid)).toBeGreaterThan(0);
});

test('without a time in both, they are compared as days of the person', () => {
  expect(compareDates({ date: '2027-03-10' }, { date: '2027-03-10' }, madrid)).toBe(0);
  expect(compareDates({ date: '2027-03-10' }, { date: '2027-03-11' }, madrid)).toBeLessThan(0);

  // It is the night of the 10th in New York, and already the 11th in Madrid.
  expect(compareDates(newYorkNight, { date: '2027-03-10' }, 'America/New_York')).toBe(0);
  expect(compareDates(newYorkNight, { date: '2027-03-10' }, madrid)).toBeGreaterThan(0);
  expect(compareDates({ date: '2027-03-11' }, newYorkNight, madrid)).toBe(0);
});

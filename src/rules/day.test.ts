import { expect, test } from 'vitest';
import { calendarDay, dayInWords } from './day';

test('the calendar day depends on the time zone of the person', () => {
  const now = new Date('2027-03-06T23:30:00Z');

  expect(calendarDay(now, 'America/New_York')).toBe('2027-03-06');
  expect(calendarDay(now, 'Europe/Madrid')).toBe('2027-03-07');
});

test('a day is written as the voice asks, in each language', () => {
  expect(dayInWords('2027-03-06', 'en')).toBe('Sat 6 Mar 2027');
  expect(dayInWords('2027-03-06', 'es')).toBe('sáb 6 mar 2027');
});

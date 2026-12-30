import { expect, test } from 'vitest';
import { calendarDay, dayInWords, dayOver, fullDay, momentAt, untilTomorrow, monthInWords, monthOver, shortDay, weekdayAndDay, weekdays } from './day';

test('the calendar day depends on the time zone of the person', () => {
  const now = new Date('2027-03-06T23:30:00Z');

  expect(calendarDay(now, 'America/New_York')).toBe('2027-03-06');
  expect(calendarDay(now, 'Europe/Madrid')).toBe('2027-03-07');
});

test('a day is written as the voice asks, in each language', () => {
  expect(dayInWords('2027-03-06', 'en')).toBe('Sat 6 Mar 2027');
  expect(dayInWords('2027-03-06', 'es')).toBe('sáb 6 mar 2027');
  expect(shortDay('2027-03-06', 'en')).toBe('6 Mar');
  expect(shortDay('2027-03-06', 'es')).toBe('6 mar');
  expect(weekdayAndDay('2027-03-06', 'en')).toBe('Sat 6 Mar');
  expect(weekdayAndDay('2027-03-06', 'es')).toBe('sáb 6 mar');
});

test('a calendar has its months, days and weekdays in words', () => {
  expect(monthInWords('2027-03', 'en')).toBe('March 2027');
  expect(monthInWords('2027-03', 'es')).toBe('marzo 2027');
  expect(fullDay('2027-03-06', 'en')).toBe('Saturday 6 March 2027');
  expect(fullDay('2027-03-06', 'es')).toBe('sábado 6 marzo 2027');
  expect(weekdays('es').map(({ letter }) => letter).join('')).toBe('LMXJVSD');
  expect(weekdays('en')[0]).toEqual({ letter: 'M', name: 'Monday' });
});

test.each([
  ['2027-03-06', 'Europe/Madrid', '2027-03-06T22:59:00Z'],
  ['2027-03-06', 'America/New_York', '2027-03-07T04:59:00Z'],
  ['2027-03-06', 'Pacific/Kiritimati', '2027-03-06T09:59:00Z'],
  // Both Sundays the clocks change in Madrid, and the day before each.
  ['2027-03-27', 'Europe/Madrid', '2027-03-27T22:59:00Z'],
  ['2027-03-28', 'Europe/Madrid', '2027-03-28T21:59:00Z'],
  ['2027-10-30', 'Europe/Madrid', '2027-10-30T21:59:00Z'],
  ['2027-10-31', 'Europe/Madrid', '2027-10-31T22:59:00Z'],
])('23:59 on %s in %s is %s', (day, timeZone, moment) => {
  expect(momentAt(day, '23:59', timeZone)).toEqual(new Date(moment));
});

test('a time that comes round twice when the clocks go back is the second one', () => {
  // In Beirut the clocks go back at midnight, so 23:59 happens at +03:00 and again at +02:00.
  expect(momentAt('2027-10-30', '23:59', 'Asia/Beirut')).toEqual(new Date('2027-10-30T21:59:00Z'));
});

test('a time that the clocks skip is as late as it would have been', () => {
  // In Madrid, 02:30 does not exist that night: the clocks go from 02:00 to 03:00.
  expect(momentAt('2027-03-28', '02:30', 'Europe/Madrid')).toEqual(new Date('2027-03-28T01:30:00Z'));
});

test('a day whose last hour the clocks skip ends when they jump', () => {
  // In Nuuk the clocks go from 23:00 to 00:00 that night. In Beirut it is the next day that has no beginning.
  expect(momentAt('2027-03-27', '23:59', 'America/Nuuk')).toEqual(new Date('2027-03-28T00:59:00Z'));
  expect(momentAt('2027-03-27', '23:59', 'Asia/Beirut')).toEqual(new Date('2027-03-27T21:59:00Z'));
  expect(momentAt('2027-03-28', '23:59', 'Asia/Beirut')).toEqual(new Date('2027-03-28T20:59:00Z'));
});

test('a month is said over what happens in it, with its year only when it is not this one', () => {
  expect(monthOver('2027-04', '2027-03-06', 'en')).toBe('April');
  expect(monthOver('2027-04', '2027-03-06', 'es')).toBe('abril');
  expect(monthOver('2028-01', '2027-03-06', 'en')).toBe('January 2028');
  expect(monthOver('2028-01', '2027-03-06', 'es')).toBe('enero 2028');
});

test('a day that is over has its year only when it is not this one', () => {
  expect(dayOver('2027-02-26', '2027-03-06', 'en')).toBe('26 Feb');
  expect(dayOver('2026-12-26', '2027-03-06', 'en')).toBe('26 Dec 2026');
  expect(dayOver('2026-12-26', '2027-03-06', 'es')).toBe('26 dic 2026');
});

test.each([
  ['2027-03-06T20:00:00Z', 'Europe/Madrid', 3],
  ['2027-03-06T20:00:00Z', 'America/New_York', 9],
  // From midnight to midnight, on both Sundays the clocks change in Madrid.
  ['2027-03-27T23:00:00Z', 'Europe/Madrid', 23],
  ['2027-10-30T22:00:00Z', 'Europe/Madrid', 25],
  // In Beirut the clocks go back at midnight, so its last hour comes twice.
  ['2027-10-30T20:00:00Z', 'Asia/Beirut', 2],
])('at %s in %s, the next day begins in %d hours', (now, timeZone, hours) => {
  expect(untilTomorrow(new Date(now), timeZone)).toBe(hours * 60 * 60 * 1000);
});

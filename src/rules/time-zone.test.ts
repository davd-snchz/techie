import { expect, test } from 'vitest';
import { timeZoneOrUtc } from './time-zone';

test('the time zone of the browser is taken as it is', () => {
  expect(timeZoneOrUtc('America/New_York')).toBe('America/New_York');
});

test.each([null, '', 'Etc/Unknown', 'Mars/Olympus_Mons', '+02:00'])('without a real time zone, as with "%s", it is UTC', (given) => {
  expect(timeZoneOrUtc(given)).toBe('UTC');
});

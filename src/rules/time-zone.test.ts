import { expect, test } from 'vitest';
import { placeOf, timeZone, timeZoneOrUtc, timeZones, timeZoneToOffer } from './time-zone';

test('the time zone of the browser is taken as it is', () => {
  expect(timeZoneOrUtc('America/New_York')).toBe('America/New_York');
});

test.each([null, '', 'Etc/Unknown', 'Mars/Olympus_Mons', '+02:00'])('"%s" is not a time zone: at sign-up it is UTC', (given) => {
  expect(timeZone(given)).toBeNull();
  expect(timeZoneOrUtc(given)).toBe('UTC');
});

test('a device in another zone is offered that one', () => {
  expect(timeZoneToOffer('Asia/Tokyo', { timeZone: 'Europe/Madrid', declinedTimeZones: [] })).toBe('Asia/Tokyo');
});

test('nothing is offered in the zone of the account, whichever of its names the device uses', () => {
  expect(timeZoneToOffer('Europe/Madrid', { timeZone: 'Europe/Madrid', declinedTimeZones: [] })).toBeNull();
  expect(timeZoneToOffer('Asia/Kolkata', { timeZone: 'Asia/Calcutta', declinedTimeZones: [] })).toBeNull();
});

test('a zone that was declined is not offered again, and another one is', () => {
  const person = { timeZone: 'Europe/Madrid', declinedTimeZones: ['Asia/Tokyo', 'Asia/Calcutta'] };

  expect(timeZoneToOffer('Asia/Tokyo', person)).toBeNull();
  expect(timeZoneToOffer('Asia/Kolkata', person)).toBeNull();
  expect(timeZoneToOffer('America/New_York', person)).toBe('America/New_York');
});

test.each([null, 'Etc/Unknown'])('a device that does not say its zone, as with "%s", is offered nothing', (device) => {
  expect(timeZoneToOffer(device, { timeZone: 'Europe/Madrid', declinedTimeZones: [] })).toBeNull();
});

test.each([
  ['Europe/Madrid', 'Madrid'],
  ['America/New_York', 'New York'],
  ['America/North_Dakota/Center', 'Center, North Dakota'],
  ['Europe/Kiev', 'Kyiv'],
  ['UTC', 'UTC'],
])('%s is called "%s"', (zone, place) => {
  expect(placeOf(zone)).toBe(place);
});

test('the zones to choose from are grouped by region and ordered by place', () => {
  const groups = timeZones('Europe/Madrid');

  expect(groups.map(({ region }) => region)).toEqual([
    'Africa', 'America', 'Antarctica', 'Arctic', 'Asia', 'Atlantic', 'Australia', 'Europe', 'Indian', 'Pacific', 'UTC',
  ]);
  const europe = groups.find(({ region }) => region === 'Europe')!.zones;
  expect(europe.slice(0, 3)).toEqual(['Europe/Amsterdam', 'Europe/Andorra', 'Europe/Astrakhan']);
  expect(europe.indexOf('Europe/Kiev')).toBeGreaterThan(europe.indexOf('Europe/Kirov'));
});

test('the zone the person has is always among them, once', () => {
  const all = (current: string) => timeZones(current).flatMap(({ zones }) => zones);

  expect(all('UTC').filter((zone) => zone === 'UTC')).toHaveLength(1);
  expect(all('Etc/GMT+5')).toContain('Etc/GMT+5');
  expect(all('Europe/Madrid').filter((zone) => zone === 'Europe/Madrid')).toHaveLength(1);
});

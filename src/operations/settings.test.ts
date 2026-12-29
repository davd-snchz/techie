import { expect, test } from 'vitest';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { changePublicName, changeSettings, declineTimeZone } from './settings';

const email = 'ada@example.com';
const now = new Date('2027-03-06T20:00:00Z');

/** Ada, signed in from a computer and a phone. */
async function ada() {
  const auth = await createTestAuth();
  const [computer, phone] = [new Visitor(auth), new Visitor(auth)];
  await computer.signIn(email);
  await phone.signIn(email);
  return {
    auth,
    computer,
    phone,
    rename: (name: string) => changePublicName(auth, computer.headers, name, now),
    change: (settings: Parameters<typeof changeSettings>[2]) => changeSettings(auth, computer.headers, settings, now),
    decline: (timeZone: string) => declineTimeZone(auth, computer.headers, timeZone, now),
  };
}

test('a new account is by view and has declined no time zone', async () => {
  const { phone } = await ada();
  expect(await phone.person()).toMatchObject({ dayOrNight: 'by-view', declinedTimeZones: [] });
});

test('the Public Name changes on every device', async () => {
  const { rename, phone } = await ada();

  expect(await rename('  Ada   Lovelace ')).toBe('changed');
  expect(await phone.person()).toMatchObject({ publicName: 'Ada Lovelace', email });
});

test('the Public Name follows the same rules as at sign-up', async () => {
  const { auth, rename, phone } = await ada();
  await new Visitor(auth).signIn('someone@example.com', 'Ángela');

  expect(await rename('Al')).toBe('length');
  expect(await rename('áNGELA')).toBe('taken');
  expect(await phone.person()).toMatchObject({ publicName: 'Ada' });
});

test('a person can change only the capitals of their Public Name, and leaves the old one free', async () => {
  const { auth, rename, phone } = await ada();

  expect(await rename('ADA')).toBe('changed');
  expect(await phone.person()).toMatchObject({ publicName: 'ADA' });

  await rename('Lovelace');
  const other = new Visitor(auth);
  await other.signIn('someone@example.com', 'Ada');
  expect(await other.person()).toMatchObject({ publicName: 'Ada' });
});

test('language, day or night and time zone change on every device, one at a time', async () => {
  const { change, phone } = await ada();

  expect(await change({ language: 'es' })).toBe('changed');
  expect(await change({ dayOrNight: 'night' })).toBe('changed');
  expect(await change({ timeZone: 'America/New_York' })).toBe('changed');
  expect(await phone.person()).toMatchObject({ language: 'es', dayOrNight: 'night', timeZone: 'America/New_York' });
});

test('what cannot be chosen changes nothing', async () => {
  const { change, phone } = await ada();

  expect(await change({ language: 'fr' })).toBe('not-valid');
  expect(await change({ dayOrNight: 'auto' })).toBe('not-valid');
  expect(await change({ timeZone: 'Mars/Olympus_Mons' })).toBe('not-valid');
  expect(await change({ language: 'es', timeZone: null })).toBe('not-valid');
  expect(await phone.person()).toMatchObject({ language: 'en', dayOrNight: 'by-view', timeZone: 'Europe/Madrid' });
});

test('declining a time zone keeps the one of the account, and is remembered on every device', async () => {
  const { decline, phone } = await ada();

  expect(await decline('Asia/Tokyo')).toBe('changed');
  await decline('America/New_York');
  await decline('Asia/Tokyo');
  expect(await phone.person()).toMatchObject({
    timeZone: 'Europe/Madrid',
    declinedTimeZones: ['America/New_York', 'Asia/Tokyo'],
  });
});

test('two time zones declined at once are both remembered', async () => {
  const { decline, phone } = await ada();

  await Promise.all(['Asia/Tokyo', 'America/New_York', 'Europe/Paris', 'Asia/Dubai'].map(decline));
  expect((await phone.person())!.declinedTimeZones).toHaveLength(4);
});

test('changing the time zone forgets what was declined, because it was said about the previous one', async () => {
  const { change, decline, phone } = await ada();
  await decline('Asia/Tokyo');

  await change({ language: 'es' });
  expect(await phone.person()).toMatchObject({ declinedTimeZones: ['Asia/Tokyo'] });
  await change({ timeZone: 'America/New_York' });
  expect(await phone.person()).toMatchObject({ declinedTimeZones: [] });
});

test('nobody changes anything without a session, nor the account of another person', async () => {
  const { auth, computer, phone, rename, change, decline } = await ada();
  const other = new Visitor(auth);
  await other.signIn('someone@example.com', 'Someone');
  await computer.signOut();

  expect(await rename('Lovelace')).toBe('signed-out');
  expect(await change({ language: 'es' })).toBe('signed-out');
  expect(await decline('Asia/Tokyo')).toBe('signed-out');
  expect(await phone.person()).toMatchObject({ publicName: 'Ada', language: 'en', declinedTimeZones: [] });

  await changeSettings(auth, other.headers, { language: 'es' }, now);
  expect(await other.person()).toMatchObject({ language: 'es' });
  expect(await phone.person()).toMatchObject({ language: 'en' });
});

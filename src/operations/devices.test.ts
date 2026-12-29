import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { devices, signOutDevice, signOutOthers } from './devices';

const hour = 60 * 60_000;
const start = new Date('2027-03-06T20:00:00Z');

// Better Auth keeps the time of each session with its own clock.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: start }));
afterEach(() => void vi.useRealTimers());

const firefox = 'Mozilla/5.0 (X11; Linux x86_64; rv:152.0) Gecko/20100101 Firefox/152.0';
const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

/** Ada on her laptop and, an hour later, on her phone and on another one. Eve has an account too. */
async function adaAndEve() {
  const auth = await createTestAuth();
  const visitor = (userAgent: string) => Object.assign(new Visitor(auth), { userAgent });
  const [laptop, phone, tablet, eve] = [visitor(firefox), visitor(safari), visitor(safari), visitor(firefox)];
  await laptop.signIn('ada@example.com');
  await eve.signIn('eve@example.com', 'Eve');
  vi.advanceTimersByTime(hour);
  await phone.signIn('ada@example.com');
  await tablet.signIn('ada@example.com');
  const thisDevice = async (one: Visitor) => (await devices(auth, one.headers))!.find(({ current }) => current)!;
  return { auth, laptop, phone, tablet, eve, thisDevice };
}

test('a person sees the devices where they are signed in, with this one first', async () => {
  const { auth, laptop, tablet, eve } = await adaAndEve();
  await tablet.signOut();
  vi.advanceTimersByTime(2 * hour);
  await laptop.visit();

  const phone = { browser: 'Safari', system: 'iPhone', signedInAt: new Date(+start + hour), lastUsedAt: new Date(+start + hour), current: false };
  expect(await devices(auth, laptop.headers)).toEqual([
    { id: expect.any(String), browser: 'Firefox', system: 'Linux', signedInAt: start, lastUsedAt: new Date(+start + 3 * hour), current: true },
    { id: expect.any(String), ...phone },
  ]);
  expect(await devices(auth, eve.headers)).toHaveLength(1);
  expect(await devices(auth, new Visitor(auth).headers)).toBeNull();
});

test('a session that nobody has used for 30 days is no longer a device', async () => {
  const { auth, laptop } = await adaAndEve();
  vi.advanceTimersByTime(20 * 24 * hour);
  await laptop.visit();
  vi.advanceTimersByTime(11 * 24 * hour);
  expect(await devices(auth, laptop.headers)).toMatchObject([{ current: true }]);
});

test('nothing in the list would let anyone in', async () => {
  const { auth, laptop } = await adaAndEve();
  const text = JSON.stringify(await devices(auth, laptop.headers));
  const { rows } = await auth.database.$client.query<{ token: string }>('select token from session');
  expect(rows).toHaveLength(4);
  for (const { token } of rows) expect(text).not.toContain(token);
});

test('one device is signed out from another, and the rest stay', async () => {
  const { auth, laptop, phone, tablet, thisDevice } = await adaAndEve();

  expect(await signOutDevice(auth, laptop.headers, (await thisDevice(phone)).id)).toBe('changed');
  expect(await phone.person()).toBeNull();
  expect(await laptop.person()).not.toBeNull();
  expect(await tablet.person()).not.toBeNull();
});

test('all the others are signed out at once, and this one stays', async () => {
  const { auth, laptop, phone, tablet, eve } = await adaAndEve();

  expect(await signOutOthers(auth, laptop.headers)).toBe('changed');
  expect(await phone.person()).toBeNull();
  expect(await tablet.person()).toBeNull();
  expect(await laptop.person()).not.toBeNull();
  expect(await eve.person()).not.toBeNull();
});

test('nobody signs out the devices of another person, or without a session', async () => {
  const { auth, laptop, phone, eve, thisDevice } = await adaAndEve();
  const { id } = await thisDevice(phone);

  expect(await signOutDevice(auth, eve.headers, id)).toBe('changed');
  await phone.signOut();
  expect(await signOutDevice(auth, phone.headers, (await thisDevice(laptop)).id)).toBe('signed-out');
  expect(await signOutOthers(auth, phone.headers)).toBe('signed-out');
  expect(await laptop.person()).not.toBeNull();
});

test('two devices that sign out the others at once do not leave the person outside', async () => {
  const { auth, laptop, phone } = await adaAndEve();
  const answers = await Promise.all([laptop, phone].map((one) => signOutOthers(auth, one.headers)));
  expect(answers.sort()).toEqual(['changed', 'signed-out']);
  const inside = [await laptop.person(), await phone.person()].filter((person) => person !== null);
  expect(inside).toHaveLength(1);
});

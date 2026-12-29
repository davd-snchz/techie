import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { codeRequest, verification } from '@/database/schema';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { forgetExpired } from './forget-expired';
import { personalData } from './personal-data';

const hour = 60 * 60_000;
const day = 24 * hour;
const start = new Date('2027-03-06T20:00:00Z');
const after = (time: number) => new Date(start.getTime() + time);

// Better Auth keeps the time of each session with its own clock.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: start }));
afterEach(() => void vi.useRealTimers());

test('what was kept to send and check a code goes after a day, even if nobody asks for another', async () => {
  const auth = await createTestAuth();
  const { database } = auth;
  const ada = new Visitor(auth);
  await ada.askForCode('ada@example.com');
  vi.advanceTimersByTime(day - hour);
  await forgetExpired(database, after(day - hour));
  expect(await database.$count(codeRequest)).toBeGreaterThan(0);

  vi.advanceTimersByTime(hour);
  await forgetExpired(database, after(day));
  expect(await database.$count(codeRequest)).toBe(0);
  expect(await database.$count(verification)).toBe(0);
});

test('a code that still works is not touched', async () => {
  const auth = await createTestAuth();
  const ada = new Visitor(auth);
  await ada.askForCode('ada@example.com');
  await forgetExpired(auth.database, start);
  expect(await ada.enterCode('ada@example.com', ada.code)).toMatchObject({ is: 'new' });
});

test('a session that is over goes with its IP and its browser, and the ones in use stay', async () => {
  const auth = await createTestAuth();
  const [laptop, phone] = [new Visitor(auth), new Visitor(auth, '198.51.100.2')];
  await laptop.signIn('ada@example.com');
  await phone.signIn('ada@example.com');
  for (let days = 0; days < 100; days += 20) {
    vi.advanceTimersByTime(20 * day);
    await laptop.visit();
  }

  await forgetExpired(auth.database, after(100 * day));
  expect(await personalData(auth, laptop.headers, after(100 * day))).toMatchObject({ sessions: [{ ipAddress: '198.51.100.1' }] });
});

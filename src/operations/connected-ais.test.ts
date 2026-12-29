import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Ai, claude, connect, follow, readClaude } from '../../tests/operations/ai';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { connectedAis } from './connected-ais';
import { disconnect } from './disconnect';

const now = new Date('2027-03-06T20:00:00Z');
const minute = 60_000;
const day = 24 * 60 * minute;

// Better Auth and the tokens use the clock of the computer.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now }));
afterEach(() => void vi.useRealTimers());

const clock = () => vi.getMockedSystemTime()!;

async function start() {
  const auth = await createTestAuth(undefined, { readProgram: readClaude });
  const signedIn = async (name: string) => {
    const visitor = new Visitor(auth);
    await visitor.signIn(`${name.toLowerCase()}@example.com`, name);
    const person = (await visitor.person())!;
    return { visitor, person, list: () => connectedAis(auth.database, person, clock()) };
  };
  return { auth, signedIn, ada: await signedIn('Ada') };
}

const program = { receivesAt: 'http://127.0.0.1:8787/callback' };

test('a person sees each AI that they connected, the one used last first', async () => {
  const { auth, ada } = await start();
  expect(await ada.list()).toEqual([]);

  const ofClaude = await connect(ada.visitor, new Ai(auth));
  vi.advanceTimersByTime(day);
  await ada.visitor.signIn('ada@example.com');
  await connect(ada.visitor, new Ai(auth, program));
  const second = clock();
  const onSite = { sites: ['claude.example'], onDevice: false, describedAt: null };
  const onDevice = { sites: [], onDevice: true, describedAt: null };
  expect(await ada.list()).toEqual([
    { id: expect.any(String), name: 'An AI that signs up', goesTo: onDevice, connectedAt: second, lastUsedAt: second },
    { id: claude, name: 'Claude', goesTo: onSite, connectedAt: now, lastUsedAt: now },
  ]);

  vi.advanceTimersByTime(day);
  await ofClaude.renews();
  await ofClaude.call();
  expect(await ada.list()).toMatchObject([{ name: 'Claude', connectedAt: now, lastUsedAt: clock() }, { lastUsedAt: second }]);
});

test('the same AI on two devices is one connection, and two programs with the same name are two', async () => {
  const { auth, ada } = await start();
  const [web, phone] = [await connect(ada.visitor, new Ai(auth)), await connect(ada.visitor, new Ai(auth))];
  expect(await ada.list()).toHaveLength(1);

  const mine = await connect(ada.visitor, new Ai(auth, program));
  const other = await connect(ada.visitor, new Ai(auth, program));
  expect((await ada.list()).map(({ name }) => name).sort()).toEqual(['An AI that signs up', 'An AI that signs up', 'Claude']);

  await disconnect(auth.database, ada.person, other.program!.client_id);
  expect((await other.call()).status).toBe(401);
  for (const ai of [web, phone, mine]) expect((await ai.call()).status).toBe(200);
  await disconnect(auth.database, ada.person, claude);
  for (const ai of [web, phone]) expect((await ai.call()).status).toBe(401);
  expect((await ada.list()).map(({ id }) => id)).toEqual([mine.program!.client_id]);
});

test('nobody sees the ones of another person, nor those that were only asked for or have ended', async () => {
  const { auth, ada, signedIn } = await start();
  const eve = await signedIn('Eve');
  await connect(eve.visitor, new Ai(auth));
  await follow(ada.visitor, await new Ai(auth).asks());
  expect(await ada.list()).toEqual([]);

  vi.advanceTimersByTime(90 * day - minute);
  expect(await eve.list()).toHaveLength(1);
  vi.advanceTimersByTime(minute);
  expect(await eve.list()).toEqual([]);
});

test('the ones of a person stay when they sign out', async () => {
  const { auth, ada } = await start();
  await connect(ada.visitor, new Ai(auth));
  await ada.visitor.signOut();
  expect(await ada.list()).toHaveLength(1);
});

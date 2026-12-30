import { isDeepStrictEqual } from 'node:util';
import { eq, is, sql } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Auth } from '@/auth/auth';
import * as schema from '@/database/schema';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { deletePost, publishNew } from './feed';
import { noteGalaxyVisit } from './galaxy-visit';
import { createOpportunity } from './opportunities';
import { deleteAccount, personalData, signedInRecently } from './personal-data';
import { setUpvote } from './upvotes';

const now = new Date('2027-03-06T20:00:00Z');
const minute = 60_000;

// Better Auth keeps the time of each session with its own clock.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now }));
afterEach(() => void vi.useRealTimers());

/**
 * The tables that say nothing of anyone. Some hold hashes that only Techie can make again, for a day at most, and
 * others what is the same for everyone who connects an AI.
 */
const aboutNobody = [
  ...['verification', 'codeRequest', 'sentEmail', 'runningDays'],
  ...['jwks', 'oauthClient', 'oauthResource', 'oauthClientResource', 'oauthClientAssertion'],
];

/**
 * An account with something in every table that holds data of people. Whoever adds a table adds a row here:
 * until then the tests below fail.
 */
async function everythingOf(auth: Auth, name: string): Promise<Visitor> {
  const visitor = new Visitor(auth);
  await visitor.signIn(`${name}@example.com`, name);
  const person = (await visitor.person())!;

  await auth.database.insert(schema.account).values({
    id: `google-of-${name}`,
    providerId: 'google',
    accountId: `sub-of-${name}`,
    userId: person.id,
    accessToken: `access-token-of-${name}`,
    refreshToken: `refresh-token-of-${name}`,
    idToken: `id-token-of-${name}`,
    password: `password-of-${name}`,
    createdAt: now,
    updatedAt: now,
  });
  const program = { clientId: 'random-letters', name: 'Claude', redirectUris: [], createdAt: now, updatedAt: now };
  await auth.database.insert(schema.oauthClient).values({ id: 'claude', ...program }).onConflictDoNothing();
  const access = { clientId: program.clientId, userId: person.id, scopes: ['opportunities'], createdAt: now };
  await auth.database.insert(schema.oauthConsent).values({ id: `connection-of-${name}`, ...access, updatedAt: now, lastUsedAt: now });
  await auth.database.insert(schema.oauthRefreshToken).values({
    id: `renewal-of-${name}`,
    ...access,
    token: `renewal-token-of-${name}`,
    rotationReplayResponse: `renewal-answer-of-${name}`,
    expiresAt: now,
  });
  await auth.database
    .insert(schema.oauthAccessToken)
    .values({ id: `access-of-${name}`, ...access, token: `ai-token-of-${name}`, expiresAt: now });
  await noteGalaxyVisit(auth.database, person, now, now);
  const applicationWindow = { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } };
  const event = { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } };
  const own = { title: `Something of ${name}`, applicationWindow, event };
  await createOpportunity(auth.database, person, own, now);
  await publishNew(auth.database, person, { ...own, title: `Published by ${name}` }, now, { postsPerDay: 10 });
  const deleted = await publishNew(auth.database, person, { ...own, title: `Deleted by ${name}` }, now, { postsPerDay: 10 });
  if (deleted.is === 'published') await deletePost(auth.database, person, deleted.id, now);
  expect(await setUpvote(auth.database, person, await postOfZoe(auth), true, now)).toMatchObject({ is: 'saved' });
  const notice = { userId: person.id, postTitle: `Deleted from ${name}`, reason: 'spam', createdAt: now } as const;
  await auth.database.insert(schema.notice).values(notice);
  // One of a Post that no longer exists, for the rows of Eve to stay as they are when Ada leaves.
  const report = { userId: person.id, seenEdits: 0, reason: 'other', words: `Written by ${name}`, reportedAt: now } as const;
  await auth.database.insert(schema.report).values(report);
  return visitor;
}

/** One that is of neither of the two, for both to upvote. */
async function postOfZoe({ database }: Auth): Promise<string> {
  const zoe = { id: 'zoe', publicName: 'Zoe', email: 'zoe@example.com', emailVerified: true, language: 'en', timeZone: 'UTC' } as const;
  await database.insert(schema.user).values({ ...zoe, createdAt: now, updatedAt: now }).onConflictDoNothing();
  const row = { id: 'post-of-zoe', userId: zoe.id, title: 'Published by Zoe', closesOn: '2027-03-20', publishedAt: now };
  await database.insert(schema.post).values(row).onConflictDoNothing();
  return row.id;
}

// From the schema and not from Postgres, which can already have the tables of the next version.
const tables = Object.entries<unknown>(schema).filter((entry): entry is [string, PgTable] => is(entry[1], PgTable));

/** What would let someone else in as the person. */
const secrets: Record<string, string[]> = {
  session: ['token'],
  account: ['accessToken', 'refreshToken', 'idToken', 'password'],
  oauthRefreshToken: ['token', 'rotationReplayResponse'],
  oauthAccessToken: ['token'],
};

/** What only repeats other columns, for the indexes. With the secrets, it is all that is left out of the download. */
const repeated: Record<string, string[]> = { post: ['searchable'] };

type Rows = Record<string, unknown>[];

/** Every row of the tables that hold data of people, always in the same order. */
async function rowsOfPeople({ database }: Auth): Promise<Record<string, Rows>> {
  const ofPeople = tables.filter(([name]) => !aboutNobody.includes(name));
  const sorted = (rows: Rows) => rows.map((row) => [JSON.stringify(row), row] as const).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, row]) => row);
  return Object.fromEntries(await Promise.all(ofPeople.map(async ([name, table]) => [name, sorted(await database.select().from(table))])));
}

/** Eve and Ada, both with everything, and which rows were there before Ada. */
async function eveAndAda() {
  const auth = await createTestAuth();
  const eve = await everythingOf(auth, 'Eve');
  const onlyEve = await rowsOfPeople(auth);
  const ada = await everythingOf(auth, 'Ada');

  const both = await rowsOfPeople(auth);
  for (const [table, rows] of Object.entries(both)) {
    expect(rows.length, `everythingOf() has nothing for the table "${table}"`).toBeGreaterThan(onlyEve[table]!.length);
  }
  return { auth, eve, ada, adaId: (await ada.person())!.id, onlyEve, both };
}

test('no table that belongs to one of people is taken for one about nobody', () => {
  const nameOf = (one: PgTable) => tables.find(([, table]) => table === one)![0];
  const owners = (table: PgTable) => getTableConfig(table).foreignKeys.map((key) => nameOf(key.reference().foreignTable));
  const belonging = tables.filter(([, table]) => owners(table).some((name) => !aboutNobody.includes(name))).map(([name]) => name);
  expect(belonging).toContain('session');
  expect(belonging.filter((name) => aboutNobody.includes(name))).toEqual([]);
});

test('the download has every column of every row of the person, except their secrets and what is repeated, and nothing of the others', async () => {
  const { auth, ada, onlyEve, both } = await eveAndAda();

  const text = JSON.stringify(await personalData(auth, ada.headers, now));
  const downloaded = Object.values(JSON.parse(text) as object).flat();

  for (const [table, rows] of Object.entries(both)) {
    for (const row of rows) {
      const isEves = onlyEve[table]!.some((hers) => ('id' in row ? hers.id === row.id : isDeepStrictEqual(hers, row)));
      const shown = Object.entries(row).filter(([column]) => !secrets[table]?.includes(column) && !repeated[table]?.includes(column));
      const expected = JSON.parse(JSON.stringify(Object.fromEntries(shown)));
      if (isEves) expect(downloaded).not.toContainEqual(expect.objectContaining(expected));
      else expect(downloaded, `a row of "${table}" is not in the download as it is`).toContainEqual(expect.objectContaining(expected));

      for (const secret of secrets[table] ?? []) expect(text).not.toContain(row[secret]);
    }
  }
  for (const other of ['Eve', 'Zoe']) expect(text).not.toContain(other);
});

test('the download says when it was made, and has a name for each thing', async () => {
  const { auth, ada } = await eveAndAda();

  expect(await personalData(auth, ada.headers, now)).toMatchObject({
    downloadedAt: now,
    account: { email: 'ada@example.com', publicName: 'Ada', language: 'en', timeZone: 'Europe/Madrid', lastGalaxyVisitAt: now },
    waysToSignIn: [{ providerId: 'google', accountId: 'sub-of-Ada' }],
    sessions: [{ ipAddress: '198.51.100.1' }],
    connectedAis: [{ clientId: 'random-letters', name: 'Claude', lastUsedAt: now }],
    opportunities: [{ title: 'Something of Ada', status: 'pending', closesOn: '2027-03-20' }, { title: 'Published by Ada' }, { title: 'Deleted by Ada' }],
    posts: [{ title: 'Published by Ada', publishedAt: now }],
    upvotes: [{ postId: 'post-of-zoe' }],
    deletedPosts: [{ publishedAt: now }],
    reports: [{ reason: 'other', words: 'Written by Ada', reportedAt: now }],
    notices: [{ postTitle: 'Deleted from Ada', reason: 'spam' }],
  });
});

test('nobody downloads anything without a session', async () => {
  const { auth, ada } = await eveAndAda();
  await ada.signOut();
  expect(await personalData(auth, ada.headers, now)).toBeNull();
});

test('deleting the account leaves nothing of the person, and everything of the others', async () => {
  const { auth, ada, adaId, onlyEve } = await eveAndAda();

  expect(await deleteAccount(auth, ada.headers, adaId)).toMatchObject({ is: 'deleted' });
  expect(await rowsOfPeople(auth)).toEqual(onlyEve);
});

test('deleting the account signs the person out everywhere, and their email can start again', async () => {
  const { auth, ada, adaId } = await eveAndAda();
  const phone = new Visitor(auth);
  await phone.signIn('ada@example.com');
  expect(await phone.person()).toMatchObject({ id: adaId });

  const deleted = await deleteAccount(auth, ada.headers, adaId);
  if (deleted.is !== 'deleted') throw new Error('It was not deleted');
  expect(deleted.cookies).toContainEqual(expect.stringMatching(/session_token=;.*Max-Age=0/));
  expect(await ada.person()).toBeNull();
  expect(await phone.person()).toBeNull();

  await phone.signIn('ada@example.com', 'Ada');
  const again = (await phone.person())!;
  expect(again.id).not.toBe(adaId);
});

test('deleting the account needs a sign-in within the last 10 minutes, on that same device', async () => {
  const { auth, ada, adaId, both } = await eveAndAda();
  const phone = new Visitor(auth);
  expect(await signedInRecently(auth, ada.headers)).toBe(true);

  vi.advanceTimersByTime(10 * minute);
  // Using Techie renews the session, but it is not signing in.
  await ada.visit();
  await phone.signIn('ada@example.com');
  expect(await signedInRecently(auth, ada.headers)).toBe(false);
  expect(await deleteAccount(auth, ada.headers, adaId)).toEqual({ is: 'not-recent' });
  expect(await rowsOfPeople(auth)).toMatchObject({ user: both.user, opportunity: both.opportunity });

  await ada.signIn('ada@example.com');
  vi.advanceTimersByTime(10 * minute - 1000);
  expect(await signedInRecently(auth, ada.headers)).toBe(true);
  expect(await deleteAccount(auth, ada.headers, adaId)).toMatchObject({ is: 'deleted' });
});

test('nobody deletes an account without a session, nor another one than they were asked about', async () => {
  const { auth, eve, ada, adaId, both } = await eveAndAda();

  expect(await deleteAccount(auth, eve.headers, adaId)).toEqual({ is: 'another-account' });
  await ada.signOut();
  expect(await signedInRecently(auth, ada.headers)).toBe(false);
  expect(await deleteAccount(auth, ada.headers, adaId)).toEqual({ is: 'signed-out' });
  expect(await rowsOfPeople(auth)).toMatchObject({ user: both.user, opportunity: both.opportunity });
});

test('a session that is being closed from another device does not delete the account', async () => {
  const { auth, ada, adaId, both } = await eveAndAda();
  let deleting: ReturnType<typeof deleteAccount> | undefined;
  await auth.database.transaction(async (closing) => {
    await closing.select().from(schema.user).where(eq(schema.user.id, adaId)).for('update');
    deleting = deleteAccount(auth, ada.headers, adaId);
    await waitingForLock(auth);
    await closing.delete(schema.session).where(eq(schema.session.userId, adaId));
  });
  expect(await deleting).toEqual({ is: 'signed-out' });
  expect(await rowsOfPeople(auth)).toMatchObject({ user: both.user, opportunity: both.opportunity });
});

test('Better Auth has no door of its own to delete an account', async () => {
  const { auth, ada, both } = await eveAndAda();
  const ask = new Request('https://techie.example/api/auth/delete-user', {
    method: 'POST',
    headers: new Headers([...ada.headers, ['content-type', 'application/json'], ['origin', 'https://techie.example']]),
    body: '{}',
  });

  expect((await auth.better.handler(ask)).status).toBe(404);
  expect(await rowsOfPeople(auth)).toEqual(both);
});

/** Until someone waits for what another has not finished. */
const waitingForLock = (auth: Auth) =>
  vi.waitFor(async () => {
    const { rows } = await auth.database.execute(sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`);
    expect(rows).toHaveLength(1);
  });

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Auth } from '@/auth/auth';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { startDay } from './running-days';
import { noteAction } from './sign-in';
import { deleteUnusedAccounts, noteUse, warnUnusedAccounts, type AccountWarning } from './unused-accounts';

const hour = 60 * 60 * 1000;
const day = 24 * hour;

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') }));
afterEach(() => void vi.useRealTimers());
const later = (milliseconds: number) => vi.advanceTimersByTime(milliseconds);
const goTo = (moment: string) => vi.setSystemTime(new Date(moment));
const now = () => vi.getMockedSystemTime()!;

/** What `jobs` does, with a mailbox instead of a mail server. */
class Jobs {
  readonly received: AccountWarning[] = [];
  /** Addresses whose emails do not leave. */
  broken: string[] = [];
  readonly auth: Auth;

  constructor(auth: Auth) {
    this.auth = auth;
  }

  warn() {
    const send = async (warning: AccountWarning) => {
      if (this.broken.includes(warning.email)) throw new Error('The mail server does not answer');
      this.received.push(warning);
      return now();
    };
    return warnUnusedAccounts(this.auth, send, now());
  }

  delete() {
    return deleteUnusedAccounts(this.auth.database, now());
  }

  /** A look at the clock, as `jobs` does every hour: once a day there is work. */
  async look() {
    if (!(await startDay(this.auth.database, now()))) return null;
    return { deleted: await this.delete(), ...(await this.warn()) };
  }

  /** Techie keeps running for this many days. */
  async run(days: number) {
    for (let i = 0; i < days; i++) {
      later(day);
      await this.look();
    }
  }
}

/** Ada, who last used her account on 6 March 2027, on the day before the warning is due. */
async function adaAlmostForgotten(codes?: Parameters<typeof createTestAuth>[0]) {
  const auth = await createTestAuth(codes);
  const ada = new Visitor(auth);
  await ada.signIn('ada@example.com');
  const jobs = new Jobs(auth);
  goTo('2029-02-03T20:00:00Z');
  await jobs.look();
  return { auth, ada, jobs };
}

/** Who still has an account. Signing in to see it would be a use. */
async function accounts({ database }: Auth): Promise<string[]> {
  const { rows } = await database.$client.query<{ public_name: string }>('select public_name from "user" order by public_name');
  return rows.map((row) => row.public_name);
}

test('30 days before the 24 months an email leaves, once, and then the account is deleted', async () => {
  const { auth, jobs } = await adaAlmostForgotten();
  expect(jobs.received).toEqual([]);

  await jobs.run(1);
  expect(jobs.received).toEqual([
    {
      email: 'ada@example.com',
      language: 'en',
      timeZone: 'Europe/Madrid',
      lastUsedAt: new Date('2027-03-06T20:00:00Z'),
      deletedFrom: new Date('2029-03-06T20:00:00Z'),
    },
  ]);

  await jobs.run(29);
  expect(await accounts(auth)).toEqual(['Ada']);
  await jobs.run(1);
  expect(jobs.received).toHaveLength(1);
  expect(await accounts(auth)).toEqual([]);
});

test('an account from before its last use was noted is warned once too, and deleted', async () => {
  const { auth, jobs } = await adaAlmostForgotten();
  // The database wrote this one itself, with more decimals than JavaScript has.
  await auth.database.$client.query(`update "user" set last_used_at = '2027-03-06T20:00:00.123456Z'`);

  await jobs.run(31);
  expect(jobs.received).toHaveLength(1);
  await jobs.run(1);
  expect(await accounts(auth)).toEqual([]);
});

test('the email is for each person in their language, and nobody else is touched', async () => {
  const auth = await createTestAuth();
  const [ada, bea, eve] = [new Visitor(auth), new Visitor(auth), new Visitor(auth)];
  await ada.signIn('ada@example.com', 'Ada');
  await bea.askForCode('bea@example.com');
  await bea.enterCode('bea@example.com', bea.code);
  await bea.createAccount({ publicName: 'Bea', language: 'es', timeZone: 'America/Lima' });
  goTo('2028-06-01T20:00:00Z');
  await eve.signIn('eve@example.com', 'Eve');

  const jobs = new Jobs(auth);
  goTo('2029-02-03T20:00:00Z');
  await jobs.run(31);
  expect(jobs.received.map(({ email, language, timeZone }) => [email, language, timeZone]).sort()).toEqual([
    ['ada@example.com', 'en', 'Europe/Madrid'],
    ['bea@example.com', 'es', 'America/Lima'],
  ]);
  expect(await accounts(auth)).toEqual(['Eve']);
});

describe('any use keeps the account for 24 months more', () => {
  const uses: [string, (auth: Auth, ada: Visitor) => Promise<unknown>][] = [
    ['signing in', (auth) => new Visitor(auth).signIn('ada@example.com')],
    // What `/mcp` will do: it knows the person, and there is no session of a browser.
    ['a use without a browser', (auth) => auth.database.query.user.findFirst().then((ada) => noteUse(auth.database, ada!.id, now()))],
  ];

  test.each(uses)('%s, on the last day', async (_, use) => {
    const { auth, ada, jobs } = await adaAlmostForgotten();
    await jobs.run(30);
    await use(auth, ada);

    await jobs.run(60);
    expect(await accounts(auth)).toEqual(['Ada']);
    expect(jobs.received).toHaveLength(1);

    // Two years later it starts again, with another email.
    goTo('2031-02-03T20:00:00Z');
    await jobs.run(5);
    expect(jobs.received).toHaveLength(2);
    expect(jobs.received[1]!.lastUsedAt).toEqual(new Date('2029-03-05T20:00:00Z'));
    expect(await accounts(auth)).toEqual(['Ada']);
  });

  test.each([
    ['opening a page', (ada: Visitor) => ada.visit()],
    ['doing something in a page', (ada: Visitor) => noteAction(ada.auth, ada.headers, now())],
  ])('%s, noted at most once an hour', async (_, use) => {
    const { auth, jobs } = await adaAlmostForgotten();
    const ada = new Visitor(auth);
    await ada.signIn('ada@example.com');
    later(20 * day);
    await use(ada);
    const noted = now();
    later(hour - 1);
    await use(ada);

    goTo('2031-02-20T20:00:00Z');
    await jobs.run(20);
    expect(jobs.received.at(-1)!.lastUsedAt).toEqual(noted);
  });

  test('someone without a session is nobody, and asking for a code is not a use', async () => {
    const { auth, ada, jobs } = await adaAlmostForgotten();
    await jobs.run(1);
    await ada.visit();
    await noteAction(auth, ada.headers, now());
    await new Visitor(auth).askForCode('ada@example.com');
    await jobs.run(30);
    expect(await accounts(auth)).toEqual([]);
  });

  test('also while the email is leaving', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    later(day);
    const send = async () => {
      await new Visitor(auth).signIn('ada@example.com');
      return now();
    };
    await warnUnusedAccounts(auth, send, now());
    await jobs.run(60);
    expect(await accounts(auth)).toEqual(['Ada']);

    // That email is worth nothing two years later.
    goTo('2031-04-01T20:00:00Z');
    await jobs.run(30);
    expect(jobs.received).toHaveLength(1);
    expect(await accounts(auth)).toEqual(['Ada']);
  });
});

describe('without a warning that left 30 days before, the account stays', () => {
  test('when the email does not leave, and another day it is tried again', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    jobs.broken = ['ada@example.com'];
    await jobs.run(35);
    expect(await accounts(auth)).toEqual(['Ada']);

    jobs.broken = [];
    await jobs.run(30);
    expect(jobs.received).toHaveLength(1);
    expect(await accounts(auth)).toEqual(['Ada']);
    await jobs.run(1);
    expect(await accounts(auth)).toEqual([]);
  });

  test('the 30 days begin when the email leaves, even if the work of that day began earlier', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    later(day);
    const today = now();
    await startDay(auth.database, today);
    await warnUnusedAccounts(auth, async () => new Date(today.getTime() + hour), today);

    await jobs.run(30);
    expect(await accounts(auth)).toEqual(['Ada']);
    await jobs.run(1);
    expect(await accounts(auth)).toEqual([]);
  });

  test('when the computer was off, the days that it was off do not count', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    await jobs.run(11);
    later(200 * day);
    await jobs.run(19);
    expect(await accounts(auth)).toEqual(['Ada']);
    await jobs.run(1);
    expect(await accounts(auth)).toEqual([]);
  });

  test('when the computer was off for years, the email comes first', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    goTo('2035-01-01T20:00:00Z');
    await jobs.look();
    expect(jobs.received).toHaveLength(1);
    await jobs.run(29);
    expect(await accounts(auth)).toEqual(['Ada']);
  });
});

describe('a clock that jumps deletes nothing', () => {
  test('ahead, after the warning', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    await jobs.run(5);
    goTo('2040-01-01T00:00:00Z');
    for (let i = 0; i < 5; i++) {
      await jobs.look();
      later(hour);
    }
    expect(await accounts(auth)).toEqual(['Ada']);
  });

  test('ahead and back: what was warned meanwhile is warned again when it is due', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn('ada@example.com');
    const jobs = new Jobs(auth);
    await jobs.look();
    goTo('2031-01-01T00:00:00Z');
    await jobs.look();
    expect(jobs.received).toHaveLength(1);

    goTo('2029-02-03T20:00:00Z');
    await jobs.look();
    expect(jobs.received).toHaveLength(1);
    await jobs.run(30);
    expect(jobs.received).toHaveLength(2);
    expect(await accounts(auth)).toEqual(['Ada']);
    await jobs.run(1);
    expect(await accounts(auth)).toEqual([]);
  });

  test('back, and right again: a use meanwhile takes nothing from the one before', async () => {
    const auth = await createTestAuth();
    const ada = new Visitor(auth);
    await ada.signIn('ada@example.com');
    const { id } = (await ada.person())!;
    const jobs = new Jobs(auth);
    await noteUse(auth.database, id, new Date('1970-01-01T00:00:00Z'));

    goTo('2028-01-01T00:00:00Z');
    await jobs.run(40);
    expect(jobs.received).toEqual([]);
  });

  test('back and forth, after the warning', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    await jobs.run(1);
    const warned = now();
    for (let i = 0; i < 5; i++) {
      goTo('2020-01-01T00:00:00Z');
      await jobs.look();
      vi.setSystemTime(warned.getTime() + 40 * day);
      await jobs.look();
    }
    expect(await accounts(auth)).toEqual(['Ada']);
  });
});

describe('the work of a day', () => {
  test('is done once, however often it is asked and by how many at once', async () => {
    const { auth, jobs } = await adaAlmostForgotten();
    later(day);
    const looks = await Promise.all([1, 2, 3].map(() => jobs.look()));
    expect(looks.filter((look) => look !== null)).toEqual([{ deleted: 0, warned: 1, notSent: 0 }]);
    later(23 * hour);
    expect(await jobs.look()).toBeNull();

    await Promise.all([jobs.warn(), jobs.warn(), jobs.delete()]);
    expect(jobs.received).toHaveLength(1);
    expect(await accounts(auth)).toEqual(['Ada']);
  });

  test('writes to each person once, even if two begin at the same moment', async () => {
    const { jobs } = await adaAlmostForgotten();
    later(day);
    await Promise.all([1, 2, 3].map(() => jobs.warn()));
    expect(jobs.received).toHaveLength(1);
  });
});

describe('the emails of the day are for the codes', () => {
  async function manyForgotten(count: number, codes: Parameters<typeof createTestAuth>[0]) {
    const auth = await createTestAuth({ work: 2, perMinute: 1000, perHour: 1000, perDay: 1000, perVisitorHour: 1000, ...codes });
    for (let i = 0; i < count; i++) {
      await new Visitor(auth).signIn(`person${i}@example.com`, `Person ${i}`);
      later(day);
    }
    goTo('2030-01-01T20:00:00Z');
    return { auth, jobs: new Jobs(auth) };
  }

  test('at most 10 warnings leave in a day, and the others wait', async () => {
    const { auth, jobs } = await manyForgotten(12, {});
    expect(await jobs.warn()).toEqual({ warned: 10, notSent: 0 });
    expect(await jobs.warn()).toEqual({ warned: 0, notSent: 0 });
    await jobs.run(1);
    expect(new Set(jobs.received.map(({ email }) => email)).size).toBe(12);
    expect(await accounts(auth)).toHaveLength(12);
  });

  test('no warning leaves if with it new people could not get a code', async () => {
    const { auth, jobs } = await manyForgotten(3, { emailsPerDay: 10 });
    const someone = new Visitor(auth);
    for (let i = 0; i < 4; i++) await someone.askForCode(`new${i}@example.com`);

    expect(await jobs.warn()).toEqual({ warned: 1, notSent: 0 });
    expect(await someone.askForCode('new4@example.com')).toBe('sent');
  });

  test('an address that always fails does not take the turn of the others', async () => {
    const { jobs } = await manyForgotten(2, { warningsPerDay: 1 });
    jobs.broken = ['person0@example.com'];
    await jobs.run(40);
    expect(jobs.received.map(({ email }) => email)).toEqual(['person1@example.com']);
  });
});

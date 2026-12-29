import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Auth } from '@/auth/auth';
import { acceptAtGoogle, fetchWithPretendGoogle, refuseAtGoogle, type GoogleAccount } from '../../tests/google';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') });
  vi.stubGlobal('fetch', fetchWithPretendGoogle(() => Promise.reject(new Error('Only Google is asked'))));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ada: GoogleAccount = {
  sub: '110169484474386276334',
  email: 'ada@gmail.com',
  email_verified: true,
  name: 'Augusta Ada King',
  picture: 'https://lh3.googleusercontent.example/ada',
};

/** Every row of every table, except the address of `/mcp`, which is always written. */
async function everythingStored({ database }: Auth): Promise<string[]> {
  const query = async (text: string) => (await database.$client.query<{ found: string }>(text)).rows.map(({ found }) => found);
  const tables = await query("select tablename as found from pg_tables where schemaname = 'public' and tablename <> 'oauth_resource'");
  expect(tables).toContain('user');
  return (await Promise.all(tables.map((table) => query(`select row::text as found from "${table}" row`)))).flat();
}

describe('signing up with Google', () => {
  test('a new person chooses a Public Name and has an account, and then Google opens it', async () => {
    const auth = await createTestAuth();
    const visitor = new Visitor(auth);

    expect(await visitor.useGoogle(ada, { next: '/settings' })).toMatchObject({ is: 'new', next: '/settings' });
    expect(await visitor.person()).toBeNull();
    expect(await visitor.createAccount({ publicName: 'Ada L.' })).toMatchObject({ is: 'signed-in' });
    expect(await visitor.person()).toMatchObject({ publicName: 'Ada L.', email: ada.email });

    const phone = new Visitor(auth);
    expect(await phone.useGoogle(ada, { next: '/settings' })).toMatchObject({ is: 'signed-in', next: '/settings' });
    expect(await phone.person()).toEqual(await visitor.person());
  });

  test('giving up before the Public Name leaves nothing: Google asks for it again', async () => {
    const auth = await createTestAuth();
    expect(await new Visitor(auth).useGoogle(ada)).toMatchObject({ is: 'new' });

    expect(await everythingStored(auth)).toEqual([]);
    expect(await new Visitor(auth).useGoogle(ada)).toMatchObject({ is: 'new' });
  });

  test('Techie never learns the name that Google knows, and keeps none of its tokens', async () => {
    const auth = await createTestAuth();
    const visitor = new Visitor(auth);
    const { searchParams } = new URL(await visitor.pressGoogle());
    expect(searchParams.get('scope')).toBe('openid email');

    await visitor.useGoogle(ada);
    await visitor.createAccount({ publicName: 'Ada L.' });
    await visitor.useGoogle(ada);
    const stored = (await everythingStored(auth)).join();
    expect(stored).toContain(ada.sub);
    for (const secret of ['Augusta', 'googleusercontent', 'pretend-access', 'not-a-signature']) expect(stored).not.toContain(secret);
  });

  test('one Google account never gets two accounts, even if its email changes on the way', async () => {
    const auth = await createTestAuth();
    const [before, after] = [new Visitor(auth), new Visitor(auth)];
    await before.useGoogle(ada);
    await after.useGoogle({ ...ada, email: 'countess@gmail.com' });

    expect(await before.createAccount({ publicName: 'Ada' })).toMatchObject({ is: 'signed-in' });
    expect(await after.createAccount({ publicName: 'Countess' })).toEqual({ is: 'not-proved' });
    // Nothing is left of the second one: its Public Name and its email are free.
    const someoneElse = new Visitor(auth);
    await someoneElse.signIn('countess@gmail.com', 'Countess');
    expect(await someoneElse.person()).toMatchObject({ publicName: 'Countess' });
  });
});

describe('coming back from Google', () => {
  test('changing their mind there leads back to where they were, with nothing done', async () => {
    const visitor = new Visitor(await createTestAuth());
    const asked = await visitor.pressGoogle('/settings');

    expect(await visitor.comeBack(refuseAtGoogle(asked))).toMatchObject({ is: 'cancelled', next: '/settings' });
    expect(await visitor.person()).toBeNull();
  });

  test('only works in the browser that asked, once, and for 10 minutes', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(ada.email);
    const [visitor, victim] = [new Visitor(auth), new Visitor(auth)];
    const answer = acceptAtGoogle(await visitor.pressGoogle(), ada);
    await victim.pressGoogle();

    expect(await victim.comeBack(answer)).toMatchObject({ is: 'failed' });
    expect(await new Visitor(auth).comeBack(answer)).toMatchObject({ is: 'failed' });
    expect(await visitor.comeBack(answer)).toMatchObject({ is: 'signed-in' });
    expect(await visitor.comeBack(answer)).toMatchObject({ is: 'failed' });

    const late = acceptAtGoogle(await visitor.pressGoogle(), ada);
    vi.advanceTimersByTime(10 * 60_000 + 1000);
    expect(await visitor.comeBack(late)).toMatchObject({ is: 'failed' });
  });

  test('with an answer that Google does not recognise opens nothing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const visitor = new Visitor(await createTestAuth());
    const answer = new URL(refuseAtGoogle(await visitor.pressGoogle('/settings')));
    answer.searchParams.delete('error');
    answer.searchParams.set('code', 'made-up');

    expect(await visitor.comeBack(answer.href)).toMatchObject({ is: 'failed', next: '/settings' });
    expect(log.mock.calls).toEqual([[expect.any(String), 'invalid_grant']]);
  });
});

describe('an account that already exists', () => {
  test('is joined when Google vouches for its email', async () => {
    const auth = await createTestAuth();
    const byCode = new Visitor(auth);
    await byCode.signIn(ada.email, 'Ada L.');
    const atSchool: GoogleAccount = { ...ada, sub: '2', email: 'grace@school.example', hd: 'school.example' };
    const grace = new Visitor(auth);
    await grace.signIn(atSchool.email, 'Grace');

    const byGoogle = new Visitor(auth);
    expect(await byGoogle.useGoogle(ada)).toMatchObject({ is: 'signed-in' });
    expect(await byGoogle.person()).toEqual(await byCode.person());
    expect(await byGoogle.useGoogle(atSchool)).toMatchObject({ is: 'signed-in' });
    expect(await byGoogle.person()).toEqual(await grace.person());
  });

  test('is still opened by its Google account after its email changes at Google', async () => {
    const auth = await createTestAuth();
    const visitor = new Visitor(auth);
    await visitor.useGoogle(ada);
    await visitor.createAccount({ publicName: 'Ada L.' });
    await new Visitor(auth).signIn('grace@gmail.com', 'Grace');

    // Not even an email that is of another person in Techie, nor one that Google does not vouch for.
    for (const email of ['countess@gmail.com', 'grace@gmail.com', 'ada@example.com']) {
      const later = new Visitor(auth);
      expect(await later.useGoogle({ ...ada, email })).toMatchObject({ is: 'signed-in' });
      expect(await later.person()).toMatchObject({ publicName: 'Ada L.', email: ada.email });
    }
  });
});

describe('an email that Google does not vouch for', () => {
  const elsewhere: GoogleAccount = { ...ada, sub: '3', email: 'ada@example.com' };

  test('joins its account only after a code, and from then on Google is enough', async () => {
    const auth = await createTestAuth();
    const owner = new Visitor(auth);
    await owner.signIn(elsewhere.email, 'Ada L.');

    const visitor = new Visitor(auth);
    expect(await visitor.useGoogle(elsewhere, { next: '/settings' })).toMatchObject({
      is: 'not-vouched',
      email: elsewhere.email,
      next: '/settings',
    });
    expect(await visitor.person()).toBeNull();
    expect(await new Visitor(auth).useGoogle(elsewhere)).toMatchObject({ is: 'not-vouched' });

    await visitor.askForCode(elsewhere.email);
    expect(await visitor.enterCode(elsewhere.email, visitor.code)).toMatchObject({ is: 'signed-in' });

    const phone = new Visitor(auth);
    expect(await phone.useGoogle(elsewhere)).toMatchObject({ is: 'signed-in' });
    expect(await phone.person()).toEqual(await owner.person());
  });

  test('gets a new account only after a code, and from then on Google is enough', async () => {
    const auth = await createTestAuth();
    const visitor = new Visitor(auth);
    expect(await visitor.useGoogle(elsewhere)).toMatchObject({ is: 'not-vouched' });
    expect(await visitor.createAccount()).toEqual({ is: 'not-proved' });

    await visitor.askForCode(elsewhere.email);
    expect(await visitor.enterCode(elsewhere.email, visitor.code)).toMatchObject({ is: 'new' });
    expect(await visitor.createAccount({ publicName: 'Ada L.' })).toMatchObject({ is: 'signed-in' });

    const phone = new Visitor(auth);
    expect(await phone.useGoogle(elsewhere)).toMatchObject({ is: 'signed-in' });
    expect(await phone.person()).toMatchObject({ publicName: 'Ada L.' });
  });

  test('is not proved by what Google said passed as if it were proved', async () => {
    const visitor = new Visitor(await createTestAuth());
    const answer = await visitor.useGoogle(elsewhere);
    expect(answer.is).toBe('not-vouched');
    if (answer.is === 'not-vouched') expect(await visitor.createAccount({ held: answer.google })).toEqual({ is: 'not-proved' });
  });

  test('is not linked by a code to another email, by a wrong code, or half an hour later', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(elsewhere.email, 'Ada L.');
    const visitor = new Visitor(auth);
    await visitor.useGoogle(elsewhere);

    await visitor.askForCode(elsewhere.email);
    await visitor.enterCode(elsewhere.email, visitor.code === '000000' ? '111111' : '000000');
    await visitor.signIn('grace@example.com', 'Grace');
    expect(await new Visitor(auth).useGoogle(elsewhere)).toMatchObject({ is: 'not-vouched' });

    vi.advanceTimersByTime(30 * 60_000);
    await visitor.signIn(elsewhere.email);
    expect(await new Visitor(auth).useGoogle(elsewhere)).toMatchObject({ is: 'not-vouched' });
  });
});

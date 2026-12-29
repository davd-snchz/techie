import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Auth } from '@/auth/auth';
import type { CodeSettings } from '@/auth/code-settings';
import { acceptAtGoogle, fetchWithPretendGoogle } from '../../tests/google';
import { authOver, createTestAuth, Visitor } from '../../tests/operations/visitor';

const minute = 60_000;
const [old, next] = ['ada@example.com', 'countess@example.com'];

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const later = (milliseconds: number) => vi.advanceTimersByTime(milliseconds);

/** Ada, signed in on a laptop and on a phone. */
async function adaSignedIn(codes?: Partial<CodeSettings>) {
  const auth = await createTestAuth(codes);
  const [ada, phone] = [new Visitor(auth), new Visitor(auth)];
  await ada.signIn(old);
  if (codes) later(minute);
  await phone.signIn(old);
  if (codes) later(minute);
  return { auth, ada, phone };
}

/** Who gets in with a code to this address: a Public Name, or nobody yet. */
async function whoOpens(auth: Auth, email: string): Promise<string | null> {
  const visitor = new Visitor(auth);
  await visitor.askForCode(email);
  await visitor.enterCode(email, visitor.code);
  return (await visitor.person())?.publicName ?? null;
}

const otherThan = (code: string) => (code === '000000' ? '111111' : '000000');

describe('changing the email', () => {
  test('takes a code to the old address and then one to the new, and from then on the new one opens the account', async () => {
    const { auth, ada } = await adaSignedIn();
    const before = await ada.person();

    expect(await ada.askToProve('change-email')).toBe('sent');
    expect(ada.received.at(-1)).toMatchObject({ email: old });
    expect(await ada.enterProof('change-email')).toMatchObject({ is: 'proved' });
    expect(await ada.askForNewEmail(`  ${next.toUpperCase()} `)).toBe('sent');
    expect(ada.received.at(-1)).toMatchObject({ email: next });
    expect(await ada.person()).toEqual(before);
    expect(await ada.changeEmail(next)).toMatchObject({ is: 'changed' });

    expect(await ada.person()).toEqual({ ...before, email: next });
    expect(await whoOpens(auth, next)).toBe('Ada');
    expect(await whoOpens(auth, old)).toBeNull();
  });

  test('tells the old address, and closes every other session, even a copy of this one', async () => {
    const { ada, phone } = await adaSignedIn();
    const thief = ada.copy();
    expect(await thief.person()).not.toBeNull();

    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    expect(ada.told).toEqual([]);
    await ada.changeEmail(next);

    expect(ada.told).toEqual([old]);
    expect(await phone.person()).toBeNull();
    expect(await thief.person()).toBeNull();
    expect(await ada.person()).toMatchObject({ email: next });
  });

  test('an email server that is down does not undo the change', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    ada.mailIsDown = true;
    expect(await ada.changeEmail(next)).toMatchObject({ is: 'changed' });
    expect(ada.waits).toBe(3);
  });

  test('an email server that refuses the message to the old address once does not lose it', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    ada.mailIsDown = true;
    ada.mailIsBackAfterAWait = true;
    await ada.changeEmail(next);
    expect(ada.told).toEqual([old]);
    expect(ada.waits).toBe(1);
  });

  test('refuses what is not an email, and the one they already have', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    const already = ada.received.length;

    expect(await ada.askForNewEmail('countess')).toBe('not-an-email');
    expect(await ada.askForNewEmail(` ${old.toUpperCase()}`)).toBe('same');
    expect(ada.received).toHaveLength(already);
  });
});

describe('a stolen session', () => {
  test('alone cannot change the email, from its own browser or with all that Techie keeps in the one of the person', async () => {
    const { auth, ada } = await adaSignedIn();
    for (const thief of [ada.copy(), ada.copyOfEverything()]) {
      expect(await thief.askForNewEmail(next)).toBe('not-proved');
      expect(await thief.changeEmail(next, '123456')).toEqual({ is: 'not-proved' });
      // The code goes to the person, and the thief can only guess.
      await thief.askToProve('change-email');
      expect(thief.received.at(-1)).toMatchObject({ email: old });
      expect(await thief.enterProof('change-email', otherThan(thief.code))).toEqual({ is: 'wrong', triesLeft: 2 });
      expect(await thief.askForNewEmail(next)).toBe('not-proved');
    }
    expect(await whoOpens(auth, old)).toBe('Ada');
  });

  test('gets nothing from a proof that the person makes later, in their own browser', async () => {
    const { ada } = await adaSignedIn();
    const thief = ada.copyOfEverything();
    await ada.prove('change-email');
    expect(await thief.askForNewEmail(next)).toBe('not-proved');
  });

  test('that the person closes meanwhile cannot finish', async () => {
    const { ada, phone } = await adaSignedIn();
    await phone.prove('change-email');
    await phone.askForNewEmail(next);
    await phone.signOut();
    expect(await phone.changeEmail(next)).toEqual({ is: 'signed-out' });
    expect(await phone.askToProve('change-email')).toBe('signed-out');
    expect(await phone.enterProof('change-email')).toEqual({ is: 'signed-out' });
    expect(await phone.askForNewEmail(next)).toBe('signed-out');
    expect(await ada.person()).toMatchObject({ email: old });
  });
});

describe('a code', () => {
  test('for one purpose never works for another', async () => {
    const { ada } = await adaSignedIn();

    await ada.askForCode(old);
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });
    expect(await ada.enterProof('link-google')).toEqual({ is: 'over' });

    await ada.askToProve('link-google');
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });
    // The one to sign in is still there, and this is not it.
    if (ada.received.at(-1)!.code !== ada.received.at(-2)!.code) {
      expect(await ada.enterCode(old, ada.code)).toMatchObject({ is: 'wrong' });
    }

    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    expect(await ada.enterCode(next, ada.code)).toEqual({ is: 'over' });
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });
  });

  test('to the old address does not serve as the one to the new', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    const proving = ada.code;
    expect(await ada.changeEmail(next, proving)).toEqual({ is: 'over' });
  });

  test('only works in the browser that asked, and for the account that asked', async () => {
    const { auth, ada, phone } = await adaSignedIn();
    const eve = new Visitor(auth);
    await eve.signIn('eve@example.com', 'Eve');
    eve.browser = ada.browser;

    await ada.askToProve('change-email');
    expect(await phone.enterProof('change-email', ada.code)).toEqual({ is: 'over' });
    expect(await eve.enterProof('change-email', ada.code)).toEqual({ is: 'over' });
    expect(await ada.enterProof('change-email')).toMatchObject({ is: 'proved' });
  });

  test('works once, for 10 minutes, with 3 tries, and until the next one', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });

    await ada.askToProve('change-email');
    later(10 * minute);
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });

    await ada.askToProve('change-email');
    for (const triesLeft of [2, 1, 0]) {
      expect(await ada.enterProof('change-email', otherThan(ada.code))).toEqual({ is: 'wrong', triesLeft });
    }
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });

    await ada.askToProve('change-email');
    const previous = ada.code;
    await ada.askToProve('change-email');
    if (previous !== ada.code) expect(await ada.enterProof('change-email', previous)).toMatchObject({ is: 'wrong' });
    later(10 * minute - 1000);
    expect(await ada.enterProof('change-email', ` ${ada.code.slice(0, 3)} ${ada.code.slice(3)}`)).toMatchObject({ is: 'proved' });
  });

  test('tried many times at once still has 3 tries', async () => {
    const { ada } = await adaSignedIn();
    await ada.askToProve('change-email');
    const wrong = otherThan(ada.code);
    const answers = await Promise.all(Array.from({ length: 8 }, () => ada.enterProof('change-email', wrong)));
    expect(answers.filter(({ is }) => is === 'wrong')).toHaveLength(3);
    expect(await ada.enterProof('change-email')).toEqual({ is: 'over' });
  });

  test('to one new address does not give another', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    expect(await ada.changeEmail('someone-else@example.com')).toEqual({ is: 'wrong', triesLeft: 2 });
    expect(await ada.changeEmail(next)).toMatchObject({ is: 'changed' });
  });
});

describe('a proof', () => {
  test('is only for its account, its purpose and its browser', async () => {
    const { auth, ada, phone } = await adaSignedIn();
    const eve = new Visitor(auth);
    await eve.signIn('eve@example.com', 'Eve');
    await ada.prove('change-email');

    eve.browser = ada.browser;
    phone.proof = eve.proof = ada.proof;
    expect(await phone.askForNewEmail(next)).toBe('not-proved');
    expect(await eve.askForNewEmail(next)).toBe('not-proved');

    await ada.prove('link-google');
    expect(await ada.askForNewEmail(next)).toBe('not-proved');
  });

  test('works for half an hour', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    later(30 * minute - 1000);
    expect(await ada.askForNewEmail(next)).toBe('sent');
    later(1000);
    expect(await ada.changeEmail(next)).toEqual({ is: 'not-proved' });
    expect(await ada.askForNewEmail(next)).toBe('not-proved');
  });

  test('changes the email once, and then no other proof of before works', async () => {
    const { ada, phone } = await adaSignedIn();
    await phone.prove('change-email');
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    await ada.changeEmail(next);

    expect(await ada.askForNewEmail('third@example.com')).toBe('not-proved');
    await phone.signIn(next);
    expect(await phone.askForNewEmail('third@example.com')).toBe('not-proved');
  });
});

describe('several at once', () => {
  test('the same form sent twice changes the email once and leaves the person inside', async () => {
    const { ada } = await adaSignedIn();
    await ada.prove('change-email');
    await ada.askForNewEmail(next);

    const answers = await Promise.all([ada.changeEmail(next), ada.changeEmail(next)]);
    expect(answers.map(({ is }) => is).filter((is) => is === 'changed')).toHaveLength(1);
    expect(ada.told).toEqual([old]);
    expect(await ada.person()).toMatchObject({ email: next });
  });

  test('from two devices to two addresses, one wins and the other is out', async () => {
    const { ada, phone } = await adaSignedIn();
    const wanted = new Map([[ada, next], [phone, 'third@example.com']]);
    for (const [device, email] of wanted) {
      await device.prove('change-email');
      await device.askForNewEmail(email);
    }

    const answers = await Promise.all([...wanted].map(([device, email]) => device.changeEmail(email)));
    expect(answers.map(({ is }) => is).sort()).toEqual(['changed', 'signed-out']);
    const [winner, loser] = answers[0]!.is === 'changed' ? [ada, phone] : [phone, ada];
    expect(await winner.person()).toMatchObject({ email: wanted.get(winner) });
    expect(await loser.person()).toBeNull();
    expect([...ada.told, ...phone.told]).toEqual([old]);
  });

  test('two people who want the same address do not both get it', async () => {
    const { auth, ada } = await adaSignedIn();
    const eve = new Visitor(auth);
    await eve.signIn('eve@example.com', 'Eve');
    for (const one of [ada, eve]) {
      await one.prove('change-email');
      await one.askForNewEmail(next);
    }
    const answers = await Promise.all([ada.changeEmail(next), eve.changeEmail(next)]);
    expect(answers.map(({ is }) => is).sort()).toEqual(['changed', 'taken']);
    expect(await ada.person()).not.toBeNull();
    expect(await eve.person()).not.toBeNull();
  });

  /** Changes the email of Ada, and stops the change right before its end while something else happens. */
  async function whileItChanges<Result>(auth: Auth, ada: Visitor, run: () => Promise<Result>): Promise<Result> {
    await ada.prove('change-email');
    await ada.askForNewEmail(next);

    // There it waits for its turn to send an email.
    const client = await auth.database.$client.connect();
    await client.query(`select pg_advisory_lock(hashtextextended('emails', 0))`);
    const waiting = async (count: number) =>
      vi.waitFor(async () => {
        const { rowCount } = await client.query(
          `select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
        );
        expect(rowCount).toBe(count);
      });
    const changing = ada.changeEmail(next);
    await waiting(1);
    const running = run();
    await waiting(2);
    await client.query(`select pg_advisory_unlock(hashtextextended('emails', 0))`);
    client.release();
    expect(await changing).toMatchObject({ is: 'changed' });
    return running;
  }

  test('signing in with the old address while it changes does not stay open', async () => {
    const { auth, ada } = await adaSignedIn();
    const another = new Visitor(auth);
    await another.askForCode(old);

    expect(await whileItChanges(auth, ada, () => another.enterCode(old, another.code))).toEqual({ is: 'over' });
    expect(await another.person()).toBeNull();
    expect(await ada.person()).toMatchObject({ email: next });
  });

  test('a Google account of the old address that arrives while it changes is not linked', async () => {
    vi.stubGlobal('fetch', fetchWithPretendGoogle(() => Promise.reject(new Error('Only Google is asked'))));
    const { auth, ada } = await adaSignedIn();
    const google = { sub: '1', email: old, email_verified: true, hd: 'example.com', name: 'Ada', picture: '' };
    const another = new Visitor(auth);
    const answer = acceptAtGoogle(await another.pressGoogle(), google);

    expect(await whileItChanges(auth, ada, () => another.comeBack(answer))).toMatchObject({ is: 'new' });
    expect(await another.person()).toBeNull();
  });
});

describe('an address that already has an account', () => {
  test('is only said to whoever proves that it is theirs', async () => {
    const { auth, ada } = await adaSignedIn();
    await new Visitor(auth).signIn(next, 'Countess');
    await ada.prove('change-email');

    const see = async (email: string) => [
      await ada.askForNewEmail(email),
      ada.received.at(-1)!.email === email,
      ada.receivedBeforeTheAnswer,
      await ada.changeEmail(email, otherThan(ada.code)),
    ];
    expect(await see(next)).toEqual(await see('free@example.com'));

    await ada.askForNewEmail(next);
    expect(await ada.changeEmail(next)).toEqual({ is: 'taken' });
    expect(await ada.changeEmail(next)).toEqual({ is: 'over' });
    expect(await whoOpens(auth, next)).toBe('Countess');
    expect(ada.told).toEqual([]);

    // Nothing was lost: they can still choose another.
    await ada.askForNewEmail('free@example.com');
    expect(await ada.changeEmail('free@example.com')).toMatchObject({ is: 'changed' });
  });
});

describe('the limits', () => {
  const usual = { work: 2 };

  test('are the ones of any code: one a minute, 5 an hour, and work before each', async () => {
    const { ada } = await adaSignedIn(usual);
    expect(await ada.askToProve('change-email')).toBe('sent');
    expect(await ada.askToProve('link-google')).toBe('wait');
    expect(await ada.askForCode(old)).toBe('wait');
    vi.spyOn(ada, 'work').mockResolvedValue('{}');
    later(minute);
    expect(await ada.askToProve('change-email')).toBe('no-work');
  });

  test('from 60% of the emails of the day, a new address gets its code whether or not it has an account', async () => {
    const { auth, ada } = await adaSignedIn(usual);
    ada.proof = '';
    await ada.prove('change-email');
    const busy = authOver(auth.database, { ...usual, onlyAccountsAt: 1, almostOutAt: 99 });
    const asking = Object.assign(ada.copyOfEverything(), { auth: busy });
    expect(await asking.askForNewEmail(next)).toBe('sent');
    expect(asking.received).toMatchObject([{ email: next }]);
  });

  test('the message to the old address counts in the emails of the day, and leaves even when there are no more', async () => {
    const { auth, ada } = await adaSignedIn(usual);
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    const left = async () => {
      const { rows } = await auth.database.$client.query<{ kind: string }>('select kind from sent_email order by id');
      return rows.map(({ kind }) => kind);
    };
    const before = await left();
    const full = Object.assign(ada.copyOfEverything(), { auth: authOver(auth.database, { ...usual, emailsPerDay: before.length }) });

    expect(await full.changeEmail(next, ada.code)).toMatchObject({ is: 'changed' });
    expect(full.told).toEqual([old]);
    expect(await left()).toEqual([...before, 'email-changed']);
  });

  test('David is told if that message is the one that starts to run out the day', async () => {
    const { auth, ada } = await adaSignedIn(usual);
    await ada.prove('change-email');
    await ada.askForNewEmail(next);
    const almost = Object.assign(ada.copyOfEverything(), { auth: authOver(auth.database, { ...usual, almostOutAt: 5 }) });
    await almost.changeEmail(next, ada.code);
    expect(almost.alerts).toHaveLength(1);
  });
});

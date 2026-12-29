import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { authOver, createTestAuth, Visitor } from '../../tests/operations/visitor';

const minute = 60_000;
const day = 24 * 60 * minute;
const email = 'ada@example.com';

// Better Auth asks the system what time it is, so its clock is given too.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') }));
afterEach(() => void vi.useRealTimers());

const later = (milliseconds: number) => vi.advanceTimersByTime(milliseconds);

/** Another code with the same shape. */
const notThis = (code: string) => (code === '000000' ? '111111' : '000000');

describe('signing up', () => {
  test('a new person proves their email, chooses a Public Name and has an account', async () => {
    const ada = new Visitor(await createTestAuth());

    expect(await ada.askForCode(' Ada@example.com')).toBe('sent');
    expect(ada.received).toEqual([{ email, code: expect.stringMatching(/^\d{6}$/) }]);
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });
    expect(await ada.person()).toBeNull();

    expect(await ada.createAccount({ publicName: ' Ada  L. ', language: 'es', timeZone: 'America/New_York' })).toMatchObject({
      is: 'signed-in',
    });
    expect(await ada.person()).toEqual({
      id: expect.any(String),
      publicName: 'Ada L.',
      email,
      language: 'es',
      timeZone: 'America/New_York',
      dayOrNight: 'by-view',
      declinedTimeZones: [],
    });
  });

  test('giving up before the Public Name leaves no account: the next code asks for it again', async () => {
    const auth = await createTestAuth();
    const ada = new Visitor(auth);
    await ada.askForCode(email);
    await ada.enterCode(email, ada.code);

    const adaAgain = new Visitor(auth);
    await adaAgain.askForCode(email);
    expect(await adaAgain.enterCode(email, adaAgain.code)).toMatchObject({ is: 'new' });
  });

  test('an account needs a Public Name from 3 to 30 characters and the age, and says all that is missing', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.askForCode(email);
    await ada.enterCode(email, ada.code);

    expect(await ada.createAccount({ publicName: 'Al', fourteenOrOlder: false })).toEqual({
      is: 'incomplete',
      problems: { publicName: 'length', age: 'missing' },
    });
    expect(await ada.createAccount({ fourteenOrOlder: false })).toEqual({ is: 'incomplete', problems: { age: 'missing' } });
    expect(await ada.person()).toBeNull();

    expect(await ada.createAccount()).toMatchObject({ is: 'signed-in' });
  });

  test('two people cannot have the same Public Name, whatever its capitals', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn('someone@example.com', 'Ángela Ñ');

    const other = new Visitor(auth);
    await other.askForCode(email);
    await other.enterCode(email, other.code);

    expect(await other.createAccount({ publicName: 'áNGELA ñ' })).toEqual({
      is: 'incomplete',
      problems: { publicName: 'taken' },
    });
    expect(await other.createAccount({ publicName: 'Angela N' })).toMatchObject({ is: 'signed-in' });
  });

  test('of two people who choose the same Public Name at once, one gets it', async () => {
    const auth = await createTestAuth();
    const people = [new Visitor(auth), new Visitor(auth)];
    for (const [i, person] of people.entries()) {
      await person.askForCode(`person${i}@example.com`);
      await person.enterCode(`person${i}@example.com`, person.code);
    }

    const results = await Promise.all(people.map((person) => person.createAccount({ publicName: 'Ada' })));
    expect(results.map(({ is }) => is).sort()).toEqual(['incomplete', 'signed-in']);
  });

  test('an account is not created without a proved email, or half an hour after proving it', async () => {
    const auth = await createTestAuth();
    const ada = new Visitor(auth);
    expect(await ada.createAccount()).toEqual({ is: 'not-proved' });
    expect(await ada.createAccount({ held: 'made-up' })).toEqual({ is: 'not-proved' });

    await ada.askForCode(email);
    await ada.enterCode(email, ada.code);
    later(30 * minute);
    expect(await ada.createAccount()).toEqual({ is: 'not-proved' });
  });

  test('one email never gets two accounts', async () => {
    const auth = await createTestAuth();
    const browsers = [new Visitor(auth), new Visitor(auth)];
    for (const browser of browsers) {
      await browser.askForCode(email);
      await browser.enterCode(email, browser.code);
    }

    expect(await browsers[0]!.createAccount({ publicName: 'Ada' })).toMatchObject({ is: 'signed-in' });
    expect(await browsers[1]!.createAccount({ publicName: 'Other' })).toEqual({ is: 'not-proved' });
  });
});

describe('codes', () => {
  test('with an account, the code opens a session', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(email);

    const phone = new Visitor(auth);
    await phone.askForCode(email);
    expect(await phone.enterCode(email, ` ${phone.code.slice(0, 3)} ${phone.code.slice(3)}`)).toMatchObject({ is: 'signed-in' });
    expect(await phone.person()).toMatchObject({ publicName: 'Ada', email });
  });

  test('the answers are the same whether or not the account exists', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(email);

    const stranger = new Visitor(auth);
    const answers = async (address: string) => [
      await stranger.askForCode(address),
      stranger.received.at(-1)?.email === address,
      await stranger.enterCode(address, notThis(stranger.code)),
    ];
    expect(await answers(email)).toEqual(await answers('nobody@example.com'));
  });

  test('what is not an email gets no code', async () => {
    const ada = new Visitor(await createTestAuth());

    expect(await ada.askForCode('ada')).toBe('not-an-email');
    expect(ada.received).toEqual([]);
  });

  test('a code lasts 10 minutes', async () => {
    const ada = new Visitor(await createTestAuth());

    await ada.askForCode(email);
    later(10 * minute - 1000);
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });

    await ada.askForCode(email);
    later(10 * minute + 1000);
    expect(await ada.enterCode(email, ada.code)).toEqual({ is: 'over' });
  });

  test('a code allows 3 attempts', async () => {
    const ada = new Visitor(await createTestAuth());
    const wrong = () => ada.enterCode(email, notThis(ada.code));

    await ada.askForCode(email);
    expect([await wrong(), await wrong()]).toEqual([
      { is: 'wrong', triesLeft: 2 },
      { is: 'wrong', triesLeft: 1 },
    ]);
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });

    await ada.askForCode(email);
    await wrong();
    await wrong();
    expect(await wrong()).toEqual({ is: 'wrong', triesLeft: 0 });
    expect(await ada.enterCode(email, ada.code)).toEqual({ is: 'over' });
  });

  test('a code works once', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.askForCode(email);
    await ada.enterCode(email, ada.code);

    expect(await ada.enterCode(email, ada.code)).toEqual({ is: 'over' });
  });

  test('a new code cancels the previous one', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.askForCode(email);
    const first = ada.code;
    await ada.askForCode(email);
    if (ada.code === first) await ada.askForCode(email);

    expect(await ada.enterCode(email, first)).toEqual({ is: 'wrong', triesLeft: 2 });
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });
  });

  test('neither the code nor the email can be read in the database', async () => {
    const auth = await createTestAuth();
    const ada = new Visitor(auth);
    await ada.askForCode(email);

    const { rows } = await auth.database.$client.query('select v::text as stored from verification v union all select r::text from code_request r');
    expect(rows).toHaveLength(2);
    for (const { stored } of rows) {
      expect(stored).not.toContain(ada.code);
      expect(stored).not.toContain('ada');
    }
  });
});

describe('a stranger who knows the email', () => {
  test('cannot cancel the code of another person, use up its attempts or enter it', async () => {
    const auth = await createTestAuth();
    const [ada, stranger] = [new Visitor(auth), new Visitor(auth)];
    await ada.askForCode(email);

    for (let i = 0; i < 4; i++) expect(await stranger.enterCode(email, notThis(ada.code))).toEqual({ is: 'over' });
    expect(await stranger.enterCode(email, ada.code)).toEqual({ is: 'over' });
    await stranger.askForCode(email);
    for (let i = 0; i < 4; i++) await stranger.enterCode(email, notThis(stranger.code));

    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });
  });

  test('gets no more attempts by making them all at once, even against two copies of Techie', async () => {
    const auth = await createTestAuth();
    const stranger = new Visitor(auth);
    const elsewhere = authOver(auth.database);
    await stranger.askForCode(email);

    // Each burst uses at least one of the three attempts, and none is given back.
    for (let burst = 0; burst < 3; burst++) {
      const guesses = Array.from({ length: 20 }, (_, i) => stranger.enterCode(email, notThis(stranger.code), i % 2 ? elsewhere : auth));
      expect((await Promise.all(guesses)).every(({ is }) => is === 'wrong' || is === 'over')).toBe(true);
    }
    expect(await stranger.enterCode(email, stranger.code)).toEqual({ is: 'over' });
  });

  test('a code entered many times at once opens one session', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(email);
    const ada = new Visitor(auth);
    await ada.askForCode(email);

    const results = await Promise.all(Array.from({ length: 20 }, () => ada.enterCode(email, ada.code)));
    expect(results.filter(({ is }) => is === 'signed-in')).toHaveLength(1);
  });

  test('cannot go on guessing from new browsers: an email gets 20 codes a day from them', async () => {
    const auth = await createTestAuth();
    await new Visitor(auth).signIn(email);

    const askedAtOnce = await Promise.all(Array.from({ length: 30 }, () => new Visitor(auth).askForCode(email)));
    expect(askedAtOnce.filter((answer) => answer === 'sent')).toHaveLength(19);
    expect(askedAtOnce.filter((answer) => answer === 'too-many')).toHaveLength(11);
    expect(await new Visitor(auth).askForCode('other@example.com')).toBe('sent');

    later(day);
    expect(await new Visitor(auth).askForCode(email)).toBe('sent');
  });

  test('cannot lock a person out of the browsers where they have signed in before', async () => {
    const auth = await createTestAuth();
    const ada = new Visitor(auth);
    await ada.signIn(email);
    await ada.signOut();
    for (let i = 0; i < 20; i++) await new Visitor(auth).askForCode(email);

    expect(await ada.askForCode(email)).toBe('sent');
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'signed-in' });
    // Having signed in as Ada says nothing about anyone else.
    for (let i = 0; i < 20; i++) await new Visitor(auth).askForCode('other@example.com');
    expect(await ada.askForCode('other@example.com')).toBe('too-many');
  });
});

describe('sessions', () => {
  test('a session lasts 30 days from its last use', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.signIn(email);

    later(29 * day);
    await ada.visit();
    later(29 * day);
    await ada.visit();
    expect(await ada.person()).toMatchObject({ email });

    later(30 * day + 1000);
    expect(await ada.person()).toBeNull();
  });

  test('using a session makes the browser keep its cookie for 30 days more', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.signIn(email);

    later(day);
    expect(await ada.visit()).toEqual([expect.stringMatching(/session_token=.*Max-Age=2592000.*HttpOnly/)]);
    expect(await ada.visit()).toEqual([]);
  });

  test('signing out ends the session, also for whoever had copied its cookie', async () => {
    const ada = new Visitor(await createTestAuth());
    await ada.signIn(email);
    const thief = ada.copy();
    expect(await thief.person()).toMatchObject({ email });

    await ada.signOut();
    expect(await ada.person()).toBeNull();
    expect(await thief.person()).toBeNull();
  });

  test('each browser has its own session', async () => {
    const auth = await createTestAuth();
    const [computer, phone] = [new Visitor(auth), new Visitor(auth)];
    await computer.signIn(email);
    await phone.signIn(email);

    await computer.signOut();
    expect(await phone.person()).toMatchObject({ email });
  });
});

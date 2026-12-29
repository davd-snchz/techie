import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Auth } from '@/auth/auth';
import { authOver, createTestAuth, Visitor } from '../../tests/operations/visitor';

const second = 1000;
const minute = 60 * second;
const day = 24 * 60 * minute;
const email = 'ada@example.com';

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') }));
afterEach(() => void vi.useRealTimers());
const later = (milliseconds: number) => vi.advanceTimersByTime(milliseconds);

describe('the work before a code', () => {
  test('without it no code is sent', async () => {
    const auth = await createTestAuth();
    const bot = new Visitor(auth);
    const { challenge, solution } = JSON.parse(await bot.work());
    const wrong = [
      '',
      'null',
      '{}',
      JSON.stringify({ challenge, solution: { ...solution, derivedKey: '00'.repeat(32) } }),
      JSON.stringify({ challenge: { ...challenge, signature: '00'.repeat(32) }, solution }),
      JSON.stringify({ challenge: { ...challenge, parameters: { ...challenge.parameters, cost: 1 } }, solution }),
    ];

    for (const work of wrong) expect(await bot.askForCode(email, work)).toBe('no-work');
    expect(bot.received).toEqual([]);
    expect(await bot.askForCode(email, JSON.stringify({ challenge, solution }))).toBe('sent');
  });

  test('it is worth one code, during 10 minutes', async () => {
    const bot = new Visitor(await createTestAuth());
    const [used, kept, old] = [await bot.work(), await bot.work(), await bot.work()];

    const atOnce = await Promise.all([1, 2, 3].map(() => bot.askForCode(email, used)));
    expect(atOnce.sort()).toEqual(['no-work', 'no-work', 'sent']);
    later(10 * minute - second);
    expect(await bot.askForCode(email, used)).toBe('no-work');
    expect(await bot.askForCode(email, kept)).toBe('sent');
    later(second);
    expect(await bot.askForCode(email, old)).toBe('no-work');
  });
});

/** The limits of production, with almost no work. */
const usual = { work: 2 };
const bots = (auth: Auth, count: number) => Array.from({ length: count }, (_, i) => new Visitor(auth, `203.0.113.${i}`));

describe('the limits of the codes', () => {
  test('an address gets 1 code a minute and 5 an hour', async () => {
    const ada = new Visitor(await createTestAuth(usual));

    for (let i = 0; i < 5; i++) {
      expect(await ada.askForCode(email)).toBe('sent');
      expect(await ada.askForCode(email)).toBe(i < 4 ? 'wait' : 'too-many');
      later(minute);
    }
    expect(await ada.askForCode(email)).toBe('too-many');
    later(55 * minute);
    expect(await ada.askForCode(email)).toBe('sent');
  });

  test('an IP gets 20 codes an hour, whatever the addresses and the browsers', async () => {
    const auth = await createTestAuth(usual);
    const ask = (i: number, ip: string) => new Visitor(auth, ip).askForCode(`person${i}@example.com`);

    const atOnce = await Promise.all(Array.from({ length: 25 }, (_, i) => ask(i, '203.0.113.1')));
    expect(atOnce.filter((answer) => answer === 'sent')).toHaveLength(20);
    expect(atOnce.filter((answer) => answer === 'too-many')).toHaveLength(5);
    expect(await ask(30, '203.0.113.2')).toBe('sent');
    later(60 * minute);
    expect(await ask(31, '203.0.113.1')).toBe('sent');
  });

  test('whoever has a whole network of IPv6 is one visitor', async () => {
    const auth = await createTestAuth({ ...usual, perVisitorHour: 2 });
    const ask = (i: number, ip: string) => new Visitor(auth, ip).askForCode(`person${i}@example.com`);

    expect(await ask(1, '2001:db8:0:1::1')).toBe('sent');
    expect(await ask(2, '2001:db8:0:1:ffff::2')).toBe('sent');
    expect(await ask(3, '2001:db8:0:1:abcd::3')).toBe('too-many');
    expect(await ask(4, '2001:db8:0:2::1')).toBe('sent');
  });

  test('guessing from many IPs is also bounded: strangers get 10 codes a day for an address', async () => {
    const auth = await createTestAuth(usual);

    const atOnce = await Promise.all(bots(auth, 15).map((bot) => bot.askForCode(email)));
    expect(atOnce.filter((answer) => answer === 'sent')).toHaveLength(10);
    later(day);
    expect(await new Visitor(auth).askForCode(email)).toBe('sent');
  });
});

describe('while a bot asks for codes for the address of a person', () => {
  test('from its own IP, the person signs in from a new browser as if nothing happened', async () => {
    const auth = await createTestAuth(usual);
    const bot = new Visitor(auth, '203.0.113.1');
    for (let i = 0; i < 8; i++) {
      await bot.askForCode(email);
      later(minute);
    }

    const ada = new Visitor(auth);
    expect(await ada.askForCode(email)).toBe('sent');
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'new' });
  });

  test('from many IPs, or from the IP of the person, the browsers where they have signed in still work', async () => {
    const auth = await createTestAuth(usual);
    const ada = new Visitor(auth);
    await ada.signIn(email);
    await ada.signOut();
    later(minute);
    for (const bot of bots(auth, 15)) await bot.askForCode(email);
    for (let i = 0; i < 25; i++) await new Visitor(auth, ada.ip).askForCode(`person${i}@example.com`);

    expect(await ada.askForCode(email)).toBe('sent');
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'signed-in' });
    // Having signed in as Ada says nothing about anyone else.
    expect(await ada.askForCode('other@example.com')).toBe('too-many');
  });

  test('from many IPs, any email that the bot caused opens the way to a new browser', async () => {
    const auth = await createTestAuth(usual);
    await new Visitor(auth).signIn(email);
    const strangers = bots(auth, 15);
    for (const bot of strangers) await bot.askForCode(email);

    const phone = new Visitor(auth);
    expect(await phone.askForCode(email)).toBe('too-many');
    phone.pass = strangers[0]!.received[0]!.pass;
    expect(await phone.askForCode(email)).toBe('sent');
    expect(await phone.askForCode(email)).toBe('wait');
    expect(await phone.enterCode(email, phone.code)).toMatchObject({ is: 'signed-in' });
    // It only opens the address it was sent to.
    for (const bot of bots(auth, 15)) await bot.askForCode('other@example.com');
    expect(await phone.askForCode('other@example.com')).toBe('too-many');
  });

  test('if someone uses up the codes of a browser where the person signed in, the link still opens the way', async () => {
    const auth = await createTestAuth(usual);
    const shared = new Visitor(auth);
    await shared.signIn(email);
    for (let i = 0; i < 6; i++) {
      later(minute);
      await shared.askForCode(email);
    }
    expect(await shared.askForCode(email)).toBe('too-many');

    shared.pass = shared.received[0]!.pass;
    expect(await shared.askForCode(email)).toBe('sent');
  });
});

describe('the emails of a day', () => {
  /** Ada and Bea have accounts, and other people have been sent codes until this many emails left. */
  async function afterSending(emails: number) {
    const auth = await createTestAuth(usual);
    const [ada, bea] = [new Visitor(auth), new Visitor(auth)];
    await ada.signIn(email, 'Ada');
    await bea.signIn('bea@example.com', 'Bea');
    later(minute);
    for (let i = 2; i < Math.min(emails, 60); i++) await new Visitor(auth, `203.0.113.${i}`).askForCode(`person${i}@example.com`);
    // From here on only those with an account get them. These have a limit of their own.
    const fast = authOver(auth.database, { work: 2, perMinute: 1000, perHour: 1000, perDay: 1000 });
    const alerts: number[] = [];
    for (let i = 60; i < emails; i++) {
      const bot = new Visitor(fast, `203.0.113.${i}`);
      await bot.askForCode('bea@example.com');
      alerts.push(...bot.alerts);
    }
    return { auth, ada, bea, alerts };
  }

  test('until 60%, anyone gets a code', async () => {
    const { auth } = await afterSending(59);
    const someone = new Visitor(auth);

    expect(await someone.askForCode('new@example.com')).toBe('sent');
    expect(someone.received).toHaveLength(1);
  });

  test('from 60%, only who has an account, and nothing tells one address from the other', async () => {
    const { auth } = await afterSending(60);
    const see = async (address: string) => {
      const stranger = new Visitor(auth, '192.0.2.1');
      const answers: string[] = [await stranger.askForCode(address), await stranger.askForCode(address)];
      const before = stranger.receivedBeforeTheAnswer;
      for (let i = 0; i < 4; i++) answers.push(JSON.stringify(await stranger.enterCode(address, 'wrong!')));
      return { seen: { answers, before }, emails: stranger.received.length };
    };

    const [withAccount, without] = [await see(email), await see('new@example.com')];
    expect(withAccount.seen).toEqual(without.seen);
    expect(withAccount.seen.answers.slice(0, 3)).toEqual(['sent-if-account', 'wait', '{"is":"wrong","triesLeft":2}']);
    expect(withAccount.seen.before).toBe(0);
    expect([withAccount.emails, without.emails]).toEqual([1, 0]);

    const ada = new Visitor(auth);
    await ada.askForCode(email);
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'signed-in' });
  });

  test('a mail server that does not answer tells no address from the other either', async () => {
    const { auth } = await afterSending(60);
    const stranger = new Visitor(auth, '192.0.2.1');
    stranger.mailIsDown = true;

    expect(await stranger.askForCode(email)).toBe('sent-if-account');
    expect(await stranger.askForCode('new@example.com')).toBe('sent-if-account');
  });

  test('from 80%, the last ones are kept for who proves that the address is theirs', async () => {
    const { auth, ada } = await afterSending(80);
    const phone = new Visitor(auth, '192.0.2.1');

    expect(await phone.askForCode(email)).toBe('few-left');
    phone.pass = ada.received[0]!.pass;
    expect(await phone.askForCode(email)).toBe('sent-if-account');
    expect(await phone.enterCode(email, phone.code)).toMatchObject({ is: 'signed-in' });

    await ada.signOut();
    expect(await ada.askForCode(email)).toBe('sent-if-account');
    expect(await ada.enterCode(email, ada.code)).toMatchObject({ is: 'signed-in' });
  });

  test('never go over what the server accepts, and come back the next day', async () => {
    const auth = await createTestAuth({ ...usual, emailsPerDay: 10 });
    const ada = new Visitor(auth);
    await ada.signIn(email);
    const sent = [ada];
    for (let i = 0; i < 12; i++) {
      later(15 * minute);
      const bot = new Visitor(auth, `203.0.113.${i}`);
      await bot.askForCode(i < 6 ? `person${i}@example.com` : email);
      await ada.askForCode(email);
      sent.push(bot);
    }
    expect(await ada.askForCode(email)).toBe('none-left');
    expect(sent.reduce((sum, { received, alerts }) => sum + received.length + alerts.length, 0)).toBe(10);

    later(day);
    expect(await new Visitor(auth).askForCode('new@example.com')).toBe('sent');
  });

  test('at 80%, David is told once a day', async () => {
    const { auth, ada, alerts } = await afterSending(82);
    expect(alerts).toEqual([80]);

    await ada.askForCode(email);
    expect(ada.alerts).toEqual([]);
    later(day);
    const again = authOver(auth.database, { ...usual, almostOutAt: 1 });
    const bot = new Visitor(again);
    await bot.askForCode('new@example.com');
    expect(bot.alerts).toHaveLength(1);
  });

  test('if David cannot be told, the next email tries again', async () => {
    const auth = await createTestAuth({ ...usual, emailsPerDay: 100, almostOutAt: 1 });
    const ada = new Visitor(auth);
    await ada.signIn(email);
    ada.alerts.length = 0;
    later(day);

    ada.mailIsDown = true;
    await ada.askForCode(email).catch(() => {});
    ada.mailIsDown = false;
    later(minute);
    await ada.askForCode(email);
    expect(ada.alerts).toHaveLength(1);
  });
});

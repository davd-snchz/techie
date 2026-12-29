import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { acceptAtGoogle, fetchWithPretendGoogle, refuseAtGoogle, type GoogleAccount } from '../../tests/google';
import { createTestAuth, Visitor } from '../../tests/operations/visitor';
import { signOutOthers } from './devices';
import { opensWithGoogle, type Errand } from './google-trip';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-06T20:00:00Z') });
  vi.stubGlobal('fetch', fetchWithPretendGoogle(() => Promise.reject(new Error('Only Google is asked'))));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mine: GoogleAccount = { sub: '1', email: 'ada.king@gmail.com', email_verified: true, name: 'Ada', picture: 'https://a.example' };
const second: GoogleAccount = { ...mine, sub: '2', email: 'countess@example.com' };
const [link, toLink, toChange]: Errand[] = [
  { does: 'link' },
  { does: 'prove', purpose: 'link-google' },
  { does: 'prove', purpose: 'change-email' },
];
const next = '/settings/google';

async function signedIn(auth?: Awaited<ReturnType<typeof createTestAuth>>, name = 'Ada') {
  const visitor = new Visitor(auth ?? (await createTestAuth()));
  await visitor.signIn(`${name.toLowerCase()}@example.com`, name);
  return visitor;
}

/** Ada, who also opens her account with a Google account of another address. */
async function withGoogle(auth?: Parameters<typeof signedIn>[0]) {
  const ada = await signedIn(auth);
  await ada.prove('link-google');
  await ada.useGoogle(mine, { errand: link });
  return ada;
}

/** Whose account this Google account opens, from a new browser. */
async function whoOpens({ auth }: Visitor, account: GoogleAccount): Promise<string | null> {
  const visitor = new Visitor(auth);
  await visitor.useGoogle(account);
  return (await visitor.person())?.publicName ?? null;
}

describe('linking a Google account of another address', () => {
  test('takes a code to the email of the account, and then Google opens it', async () => {
    const ada = await signedIn();
    const before = await ada.person();
    expect(await opensWithGoogle(ada.auth, ada.headers)).toBe(false);

    await ada.prove('link-google');
    expect(await ada.useGoogle(mine, { errand: link, next })).toMatchObject({ is: 'linked', next });

    expect(await opensWithGoogle(ada.auth, ada.headers)).toBe(true);
    expect(await whoOpens(ada, mine)).toBe('Ada');
    expect(await ada.person()).toEqual(before);
  });

  test('one that is already linked serves as proof to link another, which Google need not vouch for', async () => {
    const ada = await withGoogle();
    expect(await ada.useGoogle(mine, { errand: toLink, next })).toMatchObject({ is: 'proved', purpose: 'link-google', next });
    expect(await ada.useGoogle(second, { errand: link })).toMatchObject({ is: 'linked' });
    expect(await whoOpens(ada, second)).toBe('Ada');
    expect(await whoOpens(ada, mine)).toBe('Ada');
  });

  test('a proof links once', async () => {
    const ada = await withGoogle();
    expect(await ada.useGoogle(second, { errand: link })).toMatchObject({ is: 'not-proved' });
    expect(await whoOpens(ada, second)).toBeNull();
  });

  test('twice at once with one proof links only one', async () => {
    const ada = await signedIn();
    await ada.prove('link-google');
    const other = ada.copyOfEverything();
    const answers = [
      [ada, acceptAtGoogle(await ada.pressGoogle(next, link), mine)],
      [other, acceptAtGoogle(await other.pressGoogle(next, link), second)],
    ] as const;
    const results = await Promise.all(answers.map(([browser, answer]) => browser.comeBack(answer)));
    expect(results.map(({ is }) => is).sort()).toEqual(['linked', 'not-proved']);
  });
});

describe('changing the email with a Google account that is already linked', () => {
  test('needs no code to the old address, which the person may have lost', async () => {
    const ada = await withGoogle();
    const already = ada.received.length;
    expect(await ada.useGoogle(mine, { errand: toChange, next: '/settings/email' })).toMatchObject({
      is: 'proved',
      purpose: 'change-email',
      next: '/settings/email',
    });
    await ada.askForNewEmail('countess@example.com');
    expect(ada.received.slice(already)).toMatchObject([{ email: 'countess@example.com' }]);
    expect(await ada.changeEmail('countess@example.com')).toMatchObject({ is: 'changed' });
    expect(await whoOpens(ada, mine)).toBe('Ada');
  });
});

describe('a stolen session', () => {
  test('alone cannot link a Google account, from its own browser or with all that Techie keeps in the one of the person', async () => {
    const ada = await signedIn();
    for (const thief of [ada.copy(), ada.copyOfEverything()]) {
      expect(await thief.useGoogle(second, { errand: link })).toMatchObject({ is: 'not-proved' });
      expect(await thief.useGoogle(second, { errand: toLink })).toMatchObject({ is: 'other-google' });
      expect(await thief.useGoogle(second, { errand: link })).toMatchObject({ is: 'not-proved' });
    }
    expect(await whoOpens(ada, second)).toBeNull();
  });

  test('proves nothing with the Google account of the thief, even if it opens an account of theirs', async () => {
    const ada = await signedIn();
    const eve = await signedIn(ada.auth, 'Eve');
    await eve.prove('link-google');
    await eve.useGoogle(second, { errand: link });

    const thief = ada.copy();
    expect(await thief.useGoogle(second, { errand: toChange })).toMatchObject({ is: 'other-google' });
    expect(await thief.askForNewEmail('eve2@example.com')).toBe('not-proved');
  });

  test('gets nothing from signing in with Google and passing it as something else', async () => {
    const ada = await withGoogle();
    await ada.prove('change-email');
    expect(await ada.useGoogle(second, { errand: link })).toMatchObject({ is: 'not-proved' });
    await ada.useGoogle(mine);
    expect(await ada.useGoogle(second, { errand: link })).toMatchObject({ is: 'not-proved' });
  });
});

describe('a Google account that opens another account', () => {
  test('stays there, and the person can still choose another with the same proof', async () => {
    const eve = await withGoogle();
    const bea = await signedIn(eve.auth, 'Bea');
    await bea.prove('link-google');

    expect(await bea.useGoogle(mine, { errand: link })).toMatchObject({ is: 'of-another' });
    expect(await whoOpens(eve, mine)).toBe('Ada');
    expect(await bea.useGoogle(second, { errand: link })).toMatchObject({ is: 'linked' });
  });

  test('linked by two people at once, only one gets it', async () => {
    const ada = await signedIn();
    const bea = await signedIn(ada.auth, 'Bea');
    const answers: [Visitor, string][] = [];
    for (const one of [ada, bea]) {
      await one.prove('link-google');
      answers.push([one, acceptAtGoogle(await one.pressGoogle(next, link), mine)]);
    }
    const results = await Promise.all(answers.map(([one, answer]) => one.comeBack(answer)));
    expect(results.map(({ is }) => is).sort()).toEqual(['linked', 'of-another']);
  });

  test('that is their own is already linked', async () => {
    const ada = await withGoogle();
    await ada.prove('link-google');
    expect(await ada.useGoogle(mine, { errand: link })).toMatchObject({ is: 'already-linked' });
  });
});

describe('coming back from Google', () => {
  test('for the account of someone who is no longer there does nothing', async () => {
    const ada = await withGoogle();
    const leaving = acceptAtGoogle(await ada.pressGoogle(next, toLink), mine);
    const phone = new Visitor(ada.auth);
    await phone.signIn('ada@example.com');
    await signOutOthers(ada.auth, phone.headers);
    expect(await ada.comeBack(leaving)).toMatchObject({ is: 'signed-out', next });

    // Someone else signs in to the same browser before Google answers.
    await ada.signIn('ada@example.com');
    const [proving, linking] = [ada.copyOfEverything(), ada.copyOfEverything()];
    const answers = [
      [proving, acceptAtGoogle(await proving.pressGoogle(next, toLink), mine)],
      [linking, acceptAtGoogle(await linking.pressGoogle(next, link), second)],
    ] as const;
    for (const [browser, answer] of answers) {
      await browser.signIn('eve@example.com', 'Eve');
      if (browser === linking) await browser.prove('link-google');
      expect(await browser.comeBack(answer)).toMatchObject({ is: 'not-proved' });
    }
  });

  test('without a session leads nowhere', async () => {
    const nobody = new Visitor(await createTestAuth());
    await expect(nobody.pressGoogle(next, link)).rejects.toThrow('session');
  });

  test('having changed their mind, or with an answer that is not valid, leaves all as it was', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ada = await signedIn();
    await ada.prove('link-google');
    const asked = await ada.pressGoogle(next, link);
    expect(await ada.comeBack(refuseAtGoogle(asked))).toMatchObject({ is: 'cancelled', next, signingIn: false });

    const wrong = new URL(refuseAtGoogle(await ada.pressGoogle(next, link)));
    wrong.searchParams.delete('error');
    wrong.searchParams.set('code', 'made-up');
    expect(await ada.comeBack(wrong.href)).toMatchObject({ is: 'failed', next, signingIn: false });
    expect(await opensWithGoogle(ada.auth, ada.headers)).toBe(false);
    expect(await ada.useGoogle(mine, { errand: link })).toMatchObject({ is: 'linked' });
  });
});

import { isAPIError } from 'better-auth/api';
import { DatabaseError } from 'pg';
import { codeTries, type Auth } from '@/auth/auth';
import { accountNotFinished, openHeldAccount, sealHeldAccount } from '@/auth/held-account';
import type { DayOrNight } from '@/rules/day-or-night';
import { emailAddress } from '@/rules/email';
import type { Language } from '@/rules/language';
import { publicName } from '@/rules/public-name';
import { timeZoneOrUtc } from '@/rules/time-zone';
import { knownBrowser, takeCodeRequest } from './code-limits';
import { linkGoogle, provedGoogle } from './google';

export type Person = {
  id: string;
  publicName: string;
  email: string;
  language: Language;
  /** The only one that counts for their dates. */
  timeZone: string;
  dayOrNight: DayOrNight;
  /** The zones of a device that they did not want instead of `timeZone`. */
  declinedTimeZones: string[];
};

/** What the browser keeps: the `Set-Cookie` headers of the session, and the proof for `askForCode`. */
export type SignedIn = { is: 'signed-in'; cookies: string[]; known: string };

export type EnteredCode =
  | SignedIn
  /** The email is proved and has no account. `held` is what `createAccount` needs to finish it. */
  | { is: 'new'; held: string }
  | { is: 'wrong'; triesLeft: number }
  /** There is no code to try: never asked for, already used, too old or with no tries left. */
  | { is: 'over' };

/**
 * Sends a code to an email. The answer never says whether it has an account.
 *
 * `browser` is a secret that each browser keeps. The code only works there, and only there is it
 * cancelled by a new one. `known` is what signing in gave that browser the last time.
 */
export async function askForCode(
  auth: Auth,
  asked: { email: string; browser: string; known: string | undefined; now: Date },
  sendCode: (email: string, code: string) => Promise<void>,
): Promise<'sent' | 'not-an-email' | 'too-many'> {
  const email = emailAddress(asked.email);
  if (!email) return 'not-an-email';
  if (!(await takeCodeRequest(auth, { ...asked, email }))) return 'too-many';

  const code = await auth.withCodesOf(asked.browser, () =>
    auth.better.api.createVerificationOTP({ body: { email, type: 'sign-in' } }),
  );
  await sendCode(email, code);
  return 'sent';
}

/**
 * Tries a code. With an account it opens a session. `google` is what `finishGoogle` gave when Google did not
 * vouch for an email: a code for that same email links the Google account.
 */
export async function enterCode(
  auth: Auth,
  given: { email: string; code: string; browser: string; google: string | undefined; headers: Headers; now: Date },
): Promise<EnteredCode> {
  const email = emailAddress(given.email);
  if (!email) return { is: 'over' };

  return auth.withCodesOf(given.browser, async () => {
    try {
      const { response, headers } = await auth.better.api.signInEmailOTP({
        body: { email, otp: given.code.replace(/\s/g, '') },
        headers: given.headers,
        returnHeaders: true,
      });
      const googleSub = await provedGoogle(auth, { ...given, email });
      if (googleSub) await linkGoogle(auth, { userId: response.user.id, googleSub, now: given.now });
      return { is: 'signed-in', cookies: headers.getSetCookie(), known: knownBrowser(auth, email, given.browser) };
    } catch (error) {
      switch (errorCode(error)) {
        case accountNotFinished:
          return {
            is: 'new',
            held: await sealHeldAccount(auth, { email, googleSub: await provedGoogle(auth, { ...given, email }) }, given.now),
          };
        case 'INVALID_OTP':
          return await triesLeft(auth, email);
        case 'OTP_EXPIRED':
        case 'TOO_MANY_ATTEMPTS':
          return { is: 'over' };
        default:
          throw error;
      }
    }
  });
}

/** Better Auth keeps a code as `<hash>:<failed tries>`, and says the same whether it was wrong or not there. */
async function triesLeft({ better }: Auth, email: string): Promise<EnteredCode> {
  const { internalAdapter } = await better.$context;
  const kept = await internalAdapter.findVerificationValue(`sign-in-otp-${email}`);
  return kept ? { is: 'wrong', triesLeft: codeTries - Number(kept.value.split(':').at(-1)) } : { is: 'over' };
}

export type NewAccount = {
  /** What `enterCode` gave. */
  held: string | undefined;
  browser: string;
  publicName: string;
  fourteenOrOlder: boolean;
  language: Language;
  /** The one the browser says, if any. */
  timeZone: unknown;
  headers: Headers;
  now: Date;
};

export type AccountProblems = { publicName?: 'length' | 'taken'; age?: 'missing' };

export type CreatedAccount =
  | SignedIn
  | { is: 'incomplete'; problems: AccountProblems }
  /** It was proved too long ago, or the email or the Google account already has an account: signing in starts again. */
  | { is: 'not-proved' };

/** Creates the account of a new person, who has already proved their email, and opens a session. */
export async function createAccount(auth: Auth, given: NewAccount): Promise<CreatedAccount> {
  const held = given.held ? await openHeldAccount(auth, given.held, given.now) : null;
  if (!held) return { is: 'not-proved' };

  const name = publicName(given.publicName);
  if (!name || !given.fourteenOrOlder) {
    const problems: AccountProblems = {};
    if (!name) problems.publicName = 'length';
    if (!given.fourteenOrOlder) problems.age = 'missing';
    return { is: 'incomplete', problems };
  }

  try {
    const { headers } = await auth.better.api.finishAccount({
      body: { ...held, publicName: name, language: given.language, timeZone: timeZoneOrUtc(given.timeZone) },
      headers: given.headers,
      returnHeaders: true,
    });
    return { is: 'signed-in', cookies: headers.getSetCookie(), known: knownBrowser(auth, held.email, given.browser) };
  } catch (error) {
    // The database has the last word, because two people can ask at the same moment.
    switch (alreadyUsed(error)) {
      case 'user_public_name_unique':
        return { is: 'incomplete', problems: { publicName: 'taken' } };
      case 'user_email_unique':
      case 'account_provider_unique':
        return { is: 'not-proved' };
      default:
        throw error;
    }
  }
}

/** Who is asking, by the cookies of their browser. */
export async function personAsking({ better }: Auth, headers: Headers): Promise<Person | null> {
  const signedIn = await better.api.getSession({ headers, query: { disableRefresh: true } });
  if (!signedIn) return null;
  const { id, name, email, language, timeZone, dayOrNight, declinedTimeZones } = signedIn.user as typeof signedIn.user & Person;
  return { id, publicName: name, email, language, timeZone, dayOrNight, declinedTimeZones };
}

/** Counts a visit as a use of the session. Gives the cookies that the browser must keep, or forget. */
export async function renewSession({ better }: Auth, headers: Headers): Promise<string[]> {
  const answer = await better.api.getSession({ headers, returnHeaders: true });
  return answer.headers.getSetCookie();
}

export async function signOut({ better }: Auth, headers: Headers): Promise<string[]> {
  const answer = await better.api.signOut({ headers, returnHeaders: true });
  return answer.headers.getSetCookie();
}

// Not `instanceof`: the error may come from another copy of the class, for the reason that `codesByBrowser` gives.
const errorCode = (error: unknown) => (isAPIError(error) ? error.body?.code : undefined);

/** The unique index of the database that refused something, if that is what happened. */
export function alreadyUsed(error: unknown): string | undefined {
  for (let cause = error; cause instanceof Error; cause = cause.cause) {
    if (cause instanceof DatabaseError && cause.code === '23505') return cause.constraint;
  }
}

import { isAPIError } from 'better-auth/api';
import { and, eq } from 'drizzle-orm';
import { codeTries, type Auth } from '@/auth/auth';
import { accountNotFinished, openHeldAccount, sealHeldAccount } from '@/auth/held-account';
import { isQueryFailed } from '@/database/query-failed';
import { session, user } from '@/database/schema';
import type { DayOrNight } from '@/rules/day-or-night';
import { emailAddress } from '@/rules/email';
import type { Language } from '@/rules/language';
import { publicName } from '@/rules/public-name';
import { timeZoneOrUtc } from '@/rules/time-zone';
import { solvedChallenge } from './code-challenge';
import { addressPass, knownBrowser, takeCodeRequest, type Asked, type Refused } from './code-limits';
import { sendAlert, type AlertMail } from './email-quota';
import { joinGoogle, provedGoogle } from './google';
import { noteUse } from './unused-accounts';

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

/** What the edge does for `askForCode`. */
export type CodeMail = AlertMail & {
  /** `pass` goes in a link. The browser that opens it can ask for codes even if strangers have used up theirs. */
  sendCode: (email: string, content: { code: string; pass: string }) => Promise<void>;
};

/** `sent-if-account`: today only those with an account get a code, and there is no saying whether one has left. */
export type AskedForCode = 'sent' | 'sent-if-account' | 'not-an-email' | Refused;

/**
 * Sends a code to an email. The answer never says whether it has an account.
 *
 * `browser` is a secret that each browser keeps. The code only works there, and only there is it
 * cancelled by a new one. `work` is the solution of a `codeChallenge`.
 */
export async function askForCode(
  auth: Auth,
  asked: Omit<Asked, 'challenge'> & { work: string },
  mail: CodeMail,
): Promise<AskedForCode> {
  const email = emailAddress(asked.email);
  if (!email) return 'not-an-email';
  const challenge = await solvedChallenge(auth, asked.work, asked.now);
  if (!challenge) return 'no-work';
  const taken = await takeCodeRequest(auth, { ...asked, email, challenge });
  if (typeof taken === 'string') return taken;
  const { onlyAccounts, leaves, alert } = taken;

  sendAlert(auth, alert, mail);

  const code = await auth.withCodesOf(
    asked.browser,
    () => auth.better.api.createVerificationOTP({ body: { email, type: 'sign-in' } }),
    { forNobody: !leaves },
  );
  const send = () => mail.sendCode(email, { code, pass: addressPass(auth, email) });
  if (!onlyAccounts) {
    await send();
    return 'sent';
  }
  // Waiting for the email to leave, or saying that it did not, would tell who has an account.
  if (leaves) mail.afterAnswering(send);
  return 'sent-if-account';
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
      if (!(await stillOpens(auth, email, response))) return { is: 'over' };
      const googleSub = await provedGoogle(auth, { ...given, email });
      if (googleSub) await joinGoogle(auth, { email, googleSub, now: given.now });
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

/**
 * Whether the account still has this email. If it was changing while the code was tried, this session began after
 * the change closed the others, so it is closed too.
 */
async function stillOpens({ database }: Auth, email: string, opened: { token: string; user: { id: string } }): Promise<boolean> {
  if ((await database.$count(user, and(eq(user.id, opened.user.id), eq(user.email, email)))) > 0) return true;
  await database.delete(session).where(eq(session.token, opened.token));
  return false;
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
export async function personAsking(auth: Auth, headers: Headers): Promise<Person | null> {
  return (await sessionAsking(auth, headers))?.person ?? null;
}

/** Who is asking, and with which of their sessions. */
export async function sessionAsking({ better }: Auth, headers: Headers): Promise<{ person: Person; sessionId: string } | null> {
  const signedIn = await better.api.getSession({ headers, query: { disableRefresh: true } });
  if (!signedIn) return null;
  const { id, name, email, language, timeZone, dayOrNight, declinedTimeZones } = signedIn.user as typeof signedIn.user & Person;
  const person = { id, publicName: name, email, language, timeZone, dayOrNight, declinedTimeZones };
  return { person, sessionId: signedIn.session.id };
}

/** Counts a visit as a use of the session and of the account. Gives the cookies that the browser must keep, or forget. */
export async function renewSession({ better, database }: Auth, headers: Headers, now: Date): Promise<string[]> {
  const answer = await better.api.getSession({ headers, returnHeaders: true });
  if (answer.response) await noteUse(database, answer.response.user.id, now);
  return answer.headers.getSetCookie();
}

/** Counts as a use of the account what a person does without opening a page. Their session stays as it is. */
export async function noteAction(auth: Auth, headers: Headers, now: Date): Promise<void> {
  const person = await personAsking(auth, headers);
  if (person) await noteUse(auth.database, person.id, now);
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
    if (isQueryFailed(cause) && cause.code === '23505') return cause.constraint;
  }
}

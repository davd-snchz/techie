'use server';

import { getLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { NotSent } from '@/mail/app';
import { codeChallenge } from '@/operations/code-challenge';
import { startGoogle } from '@/operations/google-trip';
import {
  askForCode,
  createAccount,
  enterCode,
  signOut,
  type AccountProblems,
  type AskedForCode,
} from '@/operations/sign-in';
import { returnPath } from '@/rules/return-path';
import { browserSecret, forget, keep, keepSession, read } from './cookies';
import { afterAnswering, almostOut, emailCode } from './emails';
import { step } from './steps';

/** Leads to Google, which sends the person back to `/api/auth/callback/google`. */
export async function continueWithGoogle(form: FormData): Promise<void> {
  const next = returnPath(form.get('next'));
  if (!appAuth().offersGoogle) redirect(step('email', next));
  const { address, cookies } = await startGoogle(appAuth(), { next, headers: await headers() });
  await keepSession(cookies);
  await keep('next', next);
  redirect(address);
}

type Sent = Extract<AskedForCode, 'sent' | 'sent-if-account'>;
/** Why no code has left, in the words of `SignIn`. */
export type SendProblem = Exclude<AskedForCode, Sent | 'no-work'> | 'not-sent';
export type EmailAnswer = { email: string; problem: SendProblem };

/** What the browser must solve before it asks for a code: see `do-work.ts`. */
export async function askForWork() {
  return codeChallenge(appAuth(), now());
}

export async function sendCode(_: EmailAnswer | null, form: FormData): Promise<EmailAnswer | null> {
  const email = text(form, 'email');
  const answer = await send(email, text(form, 'work'));
  if (!isSent(answer)) return { email, problem: answer };

  await keep('email', email.trim());
  redirect(step('code', form.get('next')));
}

/** Sends another code to the same email. */
export async function sendCodeAgain(work: string): Promise<Sent | SendProblem> {
  return send((await read('email')) ?? '', work);
}

const isSent = (answer: Sent | SendProblem): answer is Sent => answer === 'sent' || answer === 'sent-if-account';

async function send(email: string, work: string): Promise<Sent | SendProblem> {
  const browser = await browserSecret();
  const [known, pass] = [await read('known'), await read('pass')];
  const asked = { email, browser, known, pass, work, headers: await headers(), now: now() };
  try {
    const answer = await askForCode(appAuth(), asked, { sendCode: emailCode('sign-in'), almostOut, afterAnswering });
    if (answer === 'sent') await forget('onlyAccounts');
    if (answer === 'sent-if-account') await keep('onlyAccounts', 'yes');
    return answer === 'no-work' ? 'not-sent' : answer;
  } catch (error) {
    if (error instanceof NotSent) return 'not-sent';
    throw error;
  }
}

export type CodeAnswer = { triesLeft: number } | 'over';

export async function tryCode(_: CodeAnswer | null, form: FormData): Promise<CodeAnswer | null> {
  const given = { email: (await read('email')) ?? '', code: text(form, 'code'), browser: await browserSecret() };
  const result = await enterCode(appAuth(), { ...given, google: await read('google'), headers: await headers(), now: now() });

  switch (result.is) {
    case 'over':
      return 'over';
    case 'wrong':
      return result.triesLeft > 0 ? { triesLeft: result.triesLeft } : 'over';
    case 'new':
      await keep('held', result.held);
      return redirect(step('name', form.get('next')));
    case 'signed-in':
      return open(result, form);
  }
}

export type AccountAnswer = { publicName: string; age: boolean; problems: AccountProblems };

export async function finishAccount(_: AccountAnswer | null, form: FormData): Promise<AccountAnswer | null> {
  const publicName = text(form, 'publicName');
  const age = form.get('age') === 'yes';
  const result = await createAccount(appAuth(), {
    held: await read('held'),
    browser: await browserSecret(),
    publicName,
    fourteenOrOlder: age,
    language: await getLocale(),
    timeZone: form.get('timeZone'),
    headers: await headers(),
    now: now(),
  });

  switch (result.is) {
    case 'incomplete':
      return { publicName, age, problems: result.problems };
    case 'not-proved':
      return redirect(step('email', form.get('next')));
    case 'signed-in':
      return open(result, form);
  }
}

export async function leave(): Promise<void> {
  await keepSession(await signOut(appAuth(), await headers()));
  redirect('/');
}

async function open({ cookies, known }: { cookies: string[]; known: string }, form: FormData): Promise<never> {
  await keepSession(cookies);
  await keep('known', known);
  await forget('email');
  await forget('onlyAccounts');
  await forget('held');
  await forget('google');
  await forget('next');
  redirect(returnPath(form.get('next')));
}

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

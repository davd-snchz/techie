'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { appAuth, publicUrl } from '@/auth/app';
import { now } from '@/clock';
import { sendEmail } from '@/mail/app';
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
import { linkPath, step } from './steps';

/** Leads to Google, which sends the person back to `/api/auth/callback/google`. */
export async function continueWithGoogle(form: FormData): Promise<void> {
  const next = returnPath(form.get('next'));
  if (!appAuth().offersGoogle) redirect(step('email', next));
  const { address, cookies } = await startGoogle(appAuth(), { next, headers: await headers() });
  await keepSession(cookies);
  redirect(address);
}

type Sent = Extract<AskedForCode, 'sent' | 'sent-if-account'>;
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
    const answer = await askForCode(appAuth(), asked, { sendCode: emailCode, almostOut: emailDavid, afterAnswering });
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
  redirect(returnPath(form.get('next')));
}

class NotSent extends Error {}

/** Written in the language of the page, which is the one the person is reading. */
async function emailCode(to: string, { code, pass }: { code: string; pass: string }): Promise<void> {
  const t = await getTranslations('CodeEmail');
  const link = `${publicUrl()}${linkPath}?${new URLSearchParams({ pass })}`;
  await leaves({ to, subject: t('subject', { code }), text: t('text', { code, link }) });
}

/** In Spanish, which is what David reads. */
async function emailDavid(percentage: number): Promise<void> {
  const t = await getTranslations({ locale: 'es', namespace: 'AlmostOutEmail' });
  const to = process.env.ALERT_EMAIL;
  if (!to) return console.warn(`${percentage}% of the emails of the day have been sent, and ALERT_EMAIL is not set`);
  await leaves({ to, subject: t('subject', { percentage }), text: t('text', { percentage }) });
}

async function leaves(email: Parameters<typeof sendEmail>[0]): Promise<void> {
  try {
    await sendEmail(email);
  } catch (error) {
    // The whole error may carry the address, which never goes to the logs.
    const { code: reason = 'unknown', responseCode = '' } = error as { code?: string; responseCode?: number };
    console.error('An email could not be sent:', reason, responseCode);
    throw new NotSent();
  }
}

/** What fails here has already been written in the logs, and there is nobody waiting to be told. */
function afterAnswering(run: () => Promise<void>): void {
  after(() =>
    run().catch((error: unknown) => {
      if (!(error instanceof NotSent)) throw error;
    }),
  );
}

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

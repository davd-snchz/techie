'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { sendEmail } from '@/mail/app';
import { startGoogle } from '@/operations/google';
import { askForCode, createAccount, enterCode, signOut, type AccountProblems } from '@/operations/sign-in';
import { returnPath } from '@/rules/return-path';
import { browserSecret, forget, keep, keepSession, read } from './cookies';
import { step } from './steps';

/** Leads to Google, which sends the person back to `/api/auth/callback/google`. */
export async function continueWithGoogle(form: FormData): Promise<void> {
  const next = returnPath(form.get('next'));
  if (!appAuth().offersGoogle) redirect(step('email', next));
  const { address, cookies } = await startGoogle(appAuth(), { next, headers: await headers() });
  await keepSession(cookies);
  redirect(address);
}

export type SendProblem = 'not-an-email' | 'too-many' | 'not-sent';
export type EmailAnswer = { email: string; problem: SendProblem };

export async function sendCode(_: EmailAnswer | null, form: FormData): Promise<EmailAnswer | null> {
  const email = text(form, 'email');
  const answer = await send(email);
  if (answer !== 'sent') return { email, problem: answer };

  await keep('email', email.trim());
  redirect(step('code', form.get('next')));
}

/** Sends another code to the same email. */
export async function sendCodeAgain(): Promise<'sent' | SendProblem> {
  return send((await read('email')) ?? '');
}

async function send(email: string): Promise<'sent' | SendProblem> {
  const asked = { email, browser: await browserSecret(), known: await read('known'), now: now() };
  try {
    return await askForCode(appAuth(), asked, emailCode);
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
  await forget('held');
  await forget('google');
  redirect(returnPath(form.get('next')));
}

class NotSent extends Error {}

/** Written in the language of the page, which is the one the person is reading. */
async function emailCode(to: string, code: string): Promise<void> {
  const t = await getTranslations('CodeEmail');
  try {
    await sendEmail({ to, subject: t('subject', { code }), text: t('text', { code }) });
  } catch (error) {
    // The whole error may carry the address, which never goes to the logs.
    const { code: reason = 'unknown', responseCode = '' } = error as { code?: string; responseCode?: number };
    console.error('A code could not be sent:', reason, responseCode);
    throw new NotSent();
  }
}

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

'use server';

import { setTimeout } from 'node:timers/promises';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { NotSent } from '@/mail/app';
import { askForNewEmail, changeEmail } from '@/operations/change-email';
import { signOutDevice, signOutOthers } from '@/operations/devices';
import { startGoogle, type Errand } from '@/operations/google-trip';
import { askToProve, enterProof, purposes, type Purpose } from '@/operations/proof';
import { personOrSignIn } from '../../person';
import type { CodeAnswer, SendProblem } from '../../sign-in/actions';
import { browserSecret, forget, keep, keepSession, read } from '../../sign-in/cookies';
import { afterAnswering, almostOut, emailChanged, emailCode } from '../../sign-in/emails';
import { step } from '../../sign-in/steps';
import { newEmailPath, pathOf } from './paths';

/** Sends a code to the email of the person, for them to prove who they are. */
export async function sendProof(purpose: Purpose, _: SendProblem | null, form: FormData): Promise<SendProblem | null> {
  const answer = await sendProofAgain(purpose, String(form.get('work')));
  if (answer !== 'sent') return answer;
  redirect(`${pathOf[checked(purpose)]}/code`);
}

export async function sendProofAgain(given: Purpose, work: string): Promise<'sent' | SendProblem> {
  const purpose = checked(given);
  const answer = await orNotSent(async () =>
    askToProve(appAuth(), { ...(await asking(work)), purpose }, { sendCode: emailCode(purpose), almostOut, afterAnswering }),
  );
  if (answer === 'signed-out') redirect(step('email', pathOf[purpose]));
  return answer;
}

export async function tryProof(given: Purpose, _: CodeAnswer | null, form: FormData): Promise<CodeAnswer | null> {
  const purpose = checked(given);
  const typed = { purpose, code: String(form.get('code')), browser: await browserSecret() };
  const result = await enterProof(appAuth(), { ...typed, headers: await headers(), now: now() });
  switch (result.is) {
    case 'wrong':
    case 'over':
      return toTryAgain(result);
    case 'signed-out':
      return redirect(step('email', pathOf[purpose]));
    case 'proved':
      await keep('proof', result.proof);
      return redirect(pathOf[purpose]);
  }
}

export async function proveWithGoogle(form: FormData): Promise<void> {
  const purpose = checked(form.get('purpose'));
  await goToGoogle({ does: 'prove', purpose }, pathOf[purpose]);
}

export async function linkWithGoogle(): Promise<void> {
  await goToGoogle({ does: 'link' }, pathOf['link-google']);
}

export type NewEmailAnswer = { email: string; problem: SendProblem | 'same' };

export async function sendNewEmail(_: NewEmailAnswer | null, form: FormData): Promise<NewEmailAnswer | null> {
  const email = String(form.get('email'));
  const answer = await sendToNewEmail(email, String(form.get('work')));
  if (answer !== 'sent') return { email, problem: answer };
  await keep('newEmail', email.trim());
  redirect(newEmailPath);
}

/** Sends another code to the same address. */
export async function sendNewEmailAgain(work: string): Promise<'sent' | SendProblem> {
  const answer = await sendToNewEmail((await read('newEmail')) ?? '', work);
  if (answer === 'same') redirect('/settings');
  return answer;
}

async function sendToNewEmail(email: string, work: string): Promise<'sent' | 'same' | SendProblem> {
  const answer = await orNotSent(async () => {
    const asked = { ...(await asking(work)), email, proof: (await read('proof')) ?? '' };
    return askForNewEmail(appAuth(), asked, { sendCode: emailCode('new-email'), almostOut, afterAnswering });
  });
  if (answer === 'signed-out') redirect(step('email', pathOf['change-email']));
  if (answer === 'not-proved') redirect(`${pathOf['change-email']}?proof=over`);
  return answer;
}

export async function tryNewEmail(_: CodeAnswer | null, form: FormData): Promise<CodeAnswer | null> {
  const given = {
    email: (await read('newEmail')) ?? '',
    proof: (await read('proof')) ?? '',
    code: String(form.get('code')),
    browser: await browserSecret(),
  };
  const sending = { emailChanged, almostOut, afterAnswering, wait: (milliseconds: number) => setTimeout(milliseconds) };
  const result = await changeEmail(appAuth(), { ...given, headers: await headers(), now: now() }, sending);
  switch (result.is) {
    case 'wrong':
    case 'over':
      return toTryAgain(result);
    case 'taken':
      return redirect(`${pathOf['change-email']}?email=taken`);
    case 'not-proved':
      return redirect(`${pathOf['change-email']}?proof=over`);
    case 'signed-out':
      return redirect(step('email', pathOf['change-email']));
    case 'changed':
      await keepSession(result.cookies);
      await keep('known', result.known);
      await forget('proof');
      await forget('newEmail');
      return redirect('/settings?done=email');
  }
}

export async function closeDevice(form: FormData): Promise<void> {
  drawAgain(await signOutDevice(appAuth(), await headers(), String(form.get('device'))));
}

export async function closeOthers(): Promise<void> {
  drawAgain(await signOutOthers(appAuth(), await headers()));
}

function drawAgain(result: 'changed' | 'signed-out'): void {
  if (result === 'signed-out') redirect(step('email', '/settings'));
  revalidatePath('/settings');
}

async function goToGoogle(errand: Errand, next: string): Promise<never> {
  await personOrSignIn();
  if (!appAuth().offersGoogle) redirect(next);
  const { address, cookies } = await startGoogle(appAuth(), { errand, next, headers: await headers() });
  await keepSession(cookies);
  redirect(address);
}

async function asking(work: string) {
  const browser = await browserSecret();
  return { browser, known: await read('known'), pass: await read('pass'), work, headers: await headers(), now: now() };
}

async function orNotSent<Answer>(send: () => Promise<Answer | 'no-work'>): Promise<Exclude<Answer, 'no-work'> | 'not-sent'> {
  try {
    const answer = await send();
    return answer === 'no-work' ? 'not-sent' : (answer as Exclude<Answer, 'no-work'>);
  } catch (error) {
    if (error instanceof NotSent) return 'not-sent';
    throw error;
  }
}

const toTryAgain = (result: { is: 'over' } | { is: 'wrong'; triesLeft: number }): CodeAnswer =>
  result.is === 'wrong' && result.triesLeft > 0 ? { triesLeft: result.triesLeft } : 'over';

/** It comes from the browser, which can send anything. */
function checked(given: unknown): Purpose {
  const purpose = purposes.find((one) => one === given);
  if (!purpose) throw new Error('That is not something to prove who you are for');
  return purpose;
}

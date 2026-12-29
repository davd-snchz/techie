import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { browserSecret, forget, keep, keepSession, read } from '@/app/sign-in/cookies';
import { step } from '@/app/sign-in/steps';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { finishGoogle } from '@/operations/google-trip';
import { returnPath } from '@/rules/return-path';

/**
 * Where Google sends people back. Its address is written in the Google client, so it cannot change. It is the
 * one that Better Auth would use, and the only one of `/api/auth` that exists: Techie needs no other.
 */
export async function GET(request: NextRequest) {
  if (!appAuth().offersGoogle) return new Response(null, { status: 404 });

  const result = await finishGoogle(appAuth(), {
    answer: Object.fromEntries(request.nextUrl.searchParams),
    browser: await browserSecret(),
    proof: (await read('proof')) ?? '',
    headers: await headers(),
    now: now(),
  });
  await keepSession(result.cookies);

  switch (result.is) {
    case 'signed-in':
      await keep('known', result.known);
      await forget('google');
      await forget('next');
      return redirect(returnPath(result.next));
    case 'new':
      await keep('held', result.held);
      await forget('google');
      return redirect(step('name', result.next));
    case 'not-vouched':
      await keep('google', result.google);
      return redirect(step('email', result.next));
    case 'cancelled':
      return redirect(result.signingIn ? step('email', result.next) : result.next);
    case 'failed':
      if (!result.signingIn) return redirect(`${result.next}?google=failed`);
      return redirect(step('email', (await read('next')) ?? result.next, { google: 'failed' }));
    // From here on, someone inside their account, who left from the page of Settings that `next` says.
    case 'proved':
      await keep('proof', result.proof);
      return redirect(result.next);
    case 'linked':
      await forget('proof');
      return redirect('/settings?done=google');
    case 'other-google':
    case 'of-another':
    case 'already-linked':
      return redirect(`${result.next}?google=${result.is}`);
    case 'not-proved':
      return redirect(`${result.next}?proof=over`);
    case 'signed-out':
      return redirect(step('email', result.next));
  }
}

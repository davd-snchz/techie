import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { browserSecret, forget, keep, keepSession } from '@/app/sign-in/cookies';
import { step } from '@/app/sign-in/steps';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { finishGoogle } from '@/operations/google';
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
    headers: await headers(),
    now: now(),
  });
  await keepSession(result.cookies);

  switch (result.is) {
    case 'signed-in':
      await keep('known', result.known);
      await forget('google');
      return redirect(returnPath(result.next));
    case 'new':
      await keep('held', result.held);
      await forget('google');
      return redirect(step('name', result.next));
    case 'not-vouched':
      await keep('google', result.google);
      return redirect(step('email', result.next));
    case 'cancelled':
      return redirect(step('email', result.next));
    case 'failed':
      return redirect(step('email', result.next, { google: 'failed' }));
  }
}

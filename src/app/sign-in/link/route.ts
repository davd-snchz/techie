import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { signInPath } from '@/rules/return-path';
import { keep } from '../cookies';

/** The link of each email with a code. It opens no session: it only lets this browser ask for codes again. */
export async function GET(request: NextRequest) {
  const pass = request.nextUrl.searchParams.get('pass') ?? '';
  // Whether it is right is only known with an email. This is its shape.
  if (/^[\w-]{43}$/.test(pass)) await keep('pass', pass);
  redirect(signInPath);
}

import { NextResponse, type NextRequest } from 'next/server';
import { addressHeader } from '@/app/address-header';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { keptLanguage, languageCookie, readingCookie } from '@/i18n/cookie';
import { noteAction, renewSession } from '@/operations/sign-in';
import { isLanguage, languageOfLanding, preferredLanguage } from '@/rules/language';

/**
 * Runs before each page. It tells the page its own address, and renews the session: a page cannot write
 * cookies, so if it renewed the session itself the browser would still forget it 30 days after signing in. Every
 * request of a person counts here as a use of their account.
 */
export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(addressHeader, request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.next({ request: { headers } });

  // Whoever reads the landing in another language than they would be given goes on in it, unless they chose one.
  const reading = languageOfLanding(request.nextUrl.pathname);
  const given = keptLanguage((name) => request.cookies.get(name)?.value) ?? preferredLanguage(request.headers.get('accept-language') ?? '');
  if (request.method === 'GET' && reading && reading !== given && !isLanguage(request.cookies.get(languageCookie)?.value)) {
    response.cookies.set(readingCookie, reading, { httpOnly: true, sameSite: 'lax' });
  }

  if (request.cookies.size === 0) return response;
  if (request.method === 'GET') {
    for (const cookie of await renewSession(appAuth(), request.headers, now())) response.headers.append('Set-Cookie', cookie);
  } else {
    // An action may be signing out or in, and writes its own cookies.
    await noteAction(appAuth(), request.headers, now());
  }
  return response;
}

// The way back from Google writes the cookie of a new session, and renewing the old one would compete with it. The
// other addresses of `api/auth`, `mcp` and `.well-known` are for programs.
export const config = { matcher: '/((?!_next/|health$|favicon.ico$|api/auth/|mcp$|\\.well-known/).*)' };

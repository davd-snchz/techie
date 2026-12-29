import { NextResponse, type NextRequest } from 'next/server';
import { appAuth } from '@/lab/app-auth';

/**
 * A page cannot write cookies. If the page were the one to renew the session, the database would say
 * 30 more days and the browser would still drop its cookie 30 days after signing in.
 */
export async function proxy(request: NextRequest) {
  const answer = await appAuth().api.getSession({ headers: request.headers, asResponse: true });
  const response = NextResponse.next();
  for (const cookie of answer.headers.getSetCookie()) response.headers.append('set-cookie', cookie);
  return response;
}

export const config = { matcher: '/lab/:path*' };

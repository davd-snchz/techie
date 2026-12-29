import { appAuth } from '@/auth/app';
import { startConnection } from '@/operations/connections';

/** Where an AI sends the person to connect it. */
export async function GET(request: Request) {
  // After signing in, Next.js looks at the next page by itself before the browser opens it. That is not a person
  // arriving, and the answer can lead to another site: with nothing to show, the browser opens it.
  const mode = request.headers.get('sec-fetch-mode');
  if (mode && mode !== 'navigate') return new Response(null, { headers: { 'cache-control': 'no-store' } });
  return startConnection(appAuth(), request);
}

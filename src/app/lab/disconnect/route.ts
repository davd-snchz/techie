import { appDatabase } from '@/database/app';
import { appAuth } from '@/lab/app-auth';
import { disconnect } from '@/lab/connections';
import { lab } from '@/lab/settings';

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(lab.publicUrl).origin) return new Response(null, { status: 403 });
  const session = await appAuth().api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 401 });
  const { clientId } = (await request.json()) as { clientId: string };
  await disconnect(appDatabase(), session.user.id, clientId);
  return new Response(null, { status: 204 });
}

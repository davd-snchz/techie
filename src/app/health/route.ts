import { appDatabase } from '@/database/app';
import { isHealthy } from '@/operations/health';

export const dynamic = 'force-dynamic';

export async function GET() {
  const healthy = await isHealthy(appDatabase());
  // Which commit runs, so that the weekly scan of the images looks at it too. Only production says it.
  const version = process.env.TECHIE_VERSION;
  return Response.json({ healthy, version }, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}

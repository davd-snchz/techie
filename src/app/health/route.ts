import { appDatabase } from '@/database/app';
import { isHealthy } from '@/operations/health';

export const dynamic = 'force-dynamic';

export async function GET() {
  const healthy = await isHealthy(appDatabase());
  return Response.json({ healthy }, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}

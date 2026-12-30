import { lte } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { codeRequest, session, verification } from '@/database/schema';

const day = 24 * 60 * 60 * 1000;

/**
 * Deletes what is only kept for a while: how often codes were asked for, the codes themselves and the sessions that
 * are over. Each one also goes when someone does the same again, but maybe nobody does. Says how many sessions there were.
 */
export async function forgetExpired(database: Database, now: Date): Promise<{ sessions: number }> {
  await database.delete(codeRequest).where(lte(codeRequest.askedAt, new Date(now.getTime() - day)));
  await database.delete(verification).where(lte(verification.expiresAt, now));
  const over = await database.delete(session).where(lte(session.expiresAt, now));
  return { sessions: over.rowCount ?? 0 };
}

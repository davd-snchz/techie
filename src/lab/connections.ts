import { and, eq } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from '@/database/schema';

export function listConnections(database: Database, userId: string) {
  return database
    .select({ clientId: oauthConsent.clientId, name: oauthClient.name, since: oauthConsent.createdAt })
    .from(oauthConsent)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
    .where(eq(oauthConsent.userId, userId));
}

/**
 * An access token is signed and never stored, so Better Auth accepts it until it expires.
 * Asking for the connection on each call is what makes disconnecting immediate.
 * A token from before the connection was made belongs to one that was cut.
 */
export async function isConnected(database: Database, userId: string, clientId: string, issuedAt: number) {
  const [connection] = await database
    .select({ since: oauthConsent.createdAt })
    .from(oauthConsent)
    .where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)));
  return Boolean(connection?.since && issuedAt >= Math.floor(connection.since.getTime() / 1000));
}

export async function disconnect(database: Database, userId: string, clientId: string) {
  await database.transaction(async (step) => {
    for (const table of [oauthAccessToken, oauthRefreshToken, oauthConsent]) {
      await step.delete(table).where(and(eq(table.userId, userId), eq(table.clientId, clientId)));
    }
  });
}

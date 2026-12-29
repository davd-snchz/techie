import { and, desc, eq, isNotNull } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { oauthClient, oauthConsent } from '@/database/schema';
import { nameOfAi, whereAccessGoes, type AccessPlaces } from '@/rules/access-target';
import { isOver } from '@/rules/connection';
import type { Person } from './sign-in';

export type ConnectedAi = {
  /** What `disconnect` asks for. */
  id: string;
  /** What the AI says it is called. Another one can say the same. */
  name: string | null;
  goesTo: AccessPlaces;
  connectedAt: Date;
  /** Give or take a minute. */
  lastUsedAt: Date;
};

/** The AIs that can use the account of a person now, with the one used last first. */
export async function connectedAis(database: Database, { id }: Pick<Person, 'id'>, now: Date): Promise<ConnectedAi[]> {
  const kept = await database
    .select({
      id: oauthClient.clientId,
      name: oauthClient.name,
      redirectUris: oauthClient.redirectUris,
      connectedAt: oauthConsent.createdAt,
      lastUsedAt: oauthConsent.lastUsedAt,
    })
    .from(oauthConsent)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
    .where(and(eq(oauthConsent.userId, id), isNotNull(oauthConsent.lastUsedAt)))
    .orderBy(desc(oauthConsent.lastUsedAt), desc(oauthConsent.createdAt), oauthClient.clientId);
  return kept
    .filter((connection) => !isOver(connection, now))
    .map(({ id, name, redirectUris, connectedAt, lastUsedAt }) => ({
      id,
      name: nameOfAi(name),
      goesTo: whereAccessGoes(id, redirectUris),
      connectedAt,
      lastUsedAt: lastUsedAt!,
    }));
}

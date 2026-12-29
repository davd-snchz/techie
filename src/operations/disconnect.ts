import { and, eq, isNull, lte, notExists, or } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { oauthAccessToken, oauthClient, oauthClientAssertion, oauthConsent, oauthRefreshToken } from '@/database/schema';
import { connectionDays } from '@/rules/connection';
import type { Transaction } from './email-quota';
import type { Person } from './sign-in';

const day = 24 * 60 * 60 * 1000;

/** Cuts the access of an AI at once, on every device where the person uses it. */
export async function disconnect(database: Database, { id }: Pick<Person, 'id'>, clientId: string): Promise<void> {
  await database.transaction((transaction) => forget(transaction, id, clientId));
}

/**
 * Deletes what no longer serves anyone: connections that have ended, programs that nobody has connected in a month
 * and access that has expired. Says how many of the first two there were.
 */
export async function forgetUnusedConnections(database: Database, now: Date): Promise<{ connections: number; programs: number }> {
  const ago = (days: number) => new Date(now.getTime() - days * day);
  return database.transaction(async (transaction) => {
    const over = await transaction
      .select({ userId: oauthConsent.userId, clientId: oauthConsent.clientId })
      .from(oauthConsent)
      .where(
        or(
          lte(oauthConsent.lastUsedAt, ago(connectionDays)),
          and(isNull(oauthConsent.lastUsedAt), lte(oauthConsent.createdAt, ago(1))),
        ),
      )
      .for('update');
    for (const { userId, clientId } of over) await forget(transaction, userId, clientId);

    await transaction.delete(oauthAccessToken).where(lte(oauthAccessToken.expiresAt, now));
    await transaction.delete(oauthClientAssertion).where(lte(oauthClientAssertion.expiresAt, now));
    // One that was renewed stays for a week: if it comes back, someone has copied it.
    await transaction
      .delete(oauthRefreshToken)
      .where(or(lte(oauthRefreshToken.expiresAt, now), lte(oauthRefreshToken.revoked, ago(7))));

    const connected = transaction.select().from(oauthConsent).where(eq(oauthConsent.clientId, oauthClient.clientId));
    const unused = await transaction.delete(oauthClient).where(and(lte(oauthClient.updatedAt, ago(30)), notExists(connected)));
    return { connections: over.length, programs: unused.rowCount ?? 0 };
  });
}

async function forget(transaction: Transaction, userId: string, clientId: string): Promise<void> {
  for (const table of [oauthAccessToken, oauthRefreshToken, oauthConsent]) {
    await transaction.delete(table).where(and(eq(table.userId, userId), eq(table.clientId, clientId)));
  }
}

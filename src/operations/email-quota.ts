import { eq, lte } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import type { Database } from '@/database/client';
import { sentEmail } from '@/database/schema';

const day = 24 * 60 * 60 * 1000;

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** How many emails have left in the last 24 hours. The caller holds a lock, so no other leaves meanwhile. */
export async function emailsSent(transaction: Transaction, now: Date): Promise<number> {
  await transaction.delete(sentEmail).where(lte(sentEmail.sentAt, new Date(now.getTime() - day)));
  return transaction.$count(sentEmail);
}

/** To tell David that the emails of the day are running out. */
export type Alert = { id: number; percentage: number };

/** Counts one email more. If they are running out and David has not been told in a day, it gives the alert to send. */
export async function countEmail(transaction: Transaction, { codes }: Auth, now: Date): Promise<Alert | null> {
  await transaction.insert(sentEmail).values({ kind: 'code', sentAt: now });

  const sent = await emailsSent(transaction, now);
  const percentage = Math.floor((sent * 100) / codes.emailsPerDay);
  if (percentage < codes.almostOutAt || sent >= codes.emailsPerDay) return null;
  if (await transaction.$count(sentEmail, eq(sentEmail.kind, 'almost-out'))) return null;
  const [alert] = await transaction.insert(sentEmail).values({ kind: 'almost-out', sentAt: now }).returning({ id: sentEmail.id });
  return { id: alert!.id, percentage };
}

/** An alert that did not leave, so the next email tries again. */
export async function forgetAlert({ database }: Auth, { id }: Alert): Promise<void> {
  await database.delete(sentEmail).where(eq(sentEmail.id, id));
}

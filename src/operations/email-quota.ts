import { eq, lte, sql } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import type { Database } from '@/database/client';
import { sentEmail } from '@/database/schema';

const day = 24 * 60 * 60 * 1000;

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Whoever is going to send an email waits here for its turn, or several at once would all see room for one more. */
export async function oneEmailAtATime(transaction: Transaction): Promise<void> {
  await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended('emails', 0))`);
}

/** How many emails have left in the last 24 hours. The caller holds a lock, so no other leaves meanwhile. */
export async function emailsSent(transaction: Transaction, now: Date): Promise<number> {
  await transaction.delete(sentEmail).where(lte(sentEmail.sentAt, new Date(now.getTime() - day)));
  return transaction.$count(sentEmail);
}

/** To tell David that the emails of the day are running out. */
export type Alert = { id: number; percentage: number };

/** Counts one email more. If they are running out and David has not been told in a day, it gives the alert to send. */
export async function countEmail(
  transaction: Transaction,
  { codes }: Auth,
  now: Date,
  kind: 'code' | 'email-changed' = 'code',
): Promise<Alert | null> {
  await transaction.insert(sentEmail).values({ kind, sentAt: now });

  const sent = await emailsSent(transaction, now);
  const percentage = Math.floor((sent * 100) / codes.emailsPerDay);
  if (percentage < codes.almostOutAt || sent >= codes.emailsPerDay) return null;
  if (await transaction.$count(sentEmail, eq(sentEmail.kind, 'almost-out'))) return null;
  const [alert] = await transaction.insert(sentEmail).values({ kind: 'almost-out', sentAt: now }).returning({ id: sentEmail.id });
  return { id: alert!.id, percentage };
}

/** What the edge does for whoever sends an email. */
export type AlertMail = {
  /** Tells David that this percentage of the emails of the day has been sent. */
  almostOut: (percentage: number) => Promise<void>;
  /** Runs something once the browser has its answer. */
  afterAnswering: (run: () => Promise<void>) => void;
};

/** Sends the alert, if there is one, once the browser has its answer. If it does not leave, the next email tries again. */
export function sendAlert({ database }: Auth, alert: Alert | null, mail: AlertMail): void {
  if (!alert) return;
  mail.afterAnswering(async () => {
    try {
      await mail.almostOut(alert.percentage);
    } catch (error) {
      await database.delete(sentEmail).where(eq(sentEmail.id, alert.id));
      throw error;
    }
  });
}

/**
 * Counts one email that Techie sends by itself, if there is room for it. It can wait and a code cannot, so there is
 * none when it would be the one that starts to limit the codes, and only a few each day to warn of unused accounts.
 */
export async function takeEmailThatWaits(
  database: Database,
  codes: Auth['codes'],
  kind: 'unused-account' | 'reports-summary',
  now: Date,
): Promise<boolean> {
  return database.transaction(async (transaction) => {
    await oneEmailAtATime(transaction);
    const percentage = (((await emailsSent(transaction, now)) + 1) * 100) / codes.emailsPerDay;
    if (percentage >= Math.min(codes.onlyAccountsAt, codes.almostOutAt)) return false;
    if (kind === 'unused-account' && (await transaction.$count(sentEmail, eq(sentEmail.kind, kind))) >= codes.warningsPerDay) return false;
    await transaction.insert(sentEmail).values({ kind, sentAt: now });
    return true;
  });
}

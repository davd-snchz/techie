import { and, eq, gt, isNull, lte, or } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { user } from '@/database/schema';
import type { Language } from '@/rules/language';
import { postsWaiting } from './administrator';
import { takeEmailThatWaits } from './email-quota';

/** How many Posts wait, and nothing of what they say nor of who reported them. */
export type ReportsSummary = { email: string; language: Language; waiting: number };

const day = 24 * 60 * 60 * 1000;

/** Sends one. If it is not certain that it left, it must fail. */
export type SendSummary = (summary: ReportsSummary) => Promise<void>;

/**
 * Tells each one with the mark of the Administrator how many reported Posts wait, at most once a day and only if
 * there are any. An email that does not leave, or does not fit in the day, is for the next time.
 */
export async function sendReportsSummary(
  { database, codes }: Pick<Auth, 'database' | 'codes'>,
  send: SendSummary,
  now: Date,
): Promise<{ waiting: number; sent: number; notSent: number }> {
  const count = { waiting: await postsWaiting(database), sent: 0, notSent: 0 };
  if (count.waiting === 0) return count;

  const { reportsSummaryAt: last } = user;
  const due = and(
    eq(user.administrator, true),
    // One from the future was noted while the clock was wrong.
    or(isNull(last), lte(last, new Date(now.getTime() - day)), gt(last, new Date(now.getTime() + day))),
  );
  for (const { id } of await database.select({ id: user.id }).from(user).where(due)) {
    // Noted before it leaves, so that neither two at once nor one that is stopped halfway make it leave twice.
    const [to] = await database
      .update(user)
      .set({ reportsSummaryAt: now })
      .where(and(eq(user.id, id), due))
      .returning({ email: user.email, language: user.language });
    if (!to) continue;

    let left = await takeEmailThatWaits(database, codes, 'reports-summary', now);
    if (left) await send({ ...to, waiting: count.waiting }).catch(() => (left = false));
    if (left) count.sent++;
    else {
      await database.update(user).set({ reportsSummaryAt: null }).where(eq(user.id, id));
      count.notSent++;
    }
  }
  return count;
}

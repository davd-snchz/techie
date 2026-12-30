import { and, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import type { Database } from '@/database/client';
import { runningDays, user } from '@/database/schema';
import type { Language } from '@/rules/language';
import { daysOfWarning, deletedFrom, unusedAt, warningDueAt } from '@/rules/unused-account';
import { deleteAccounts } from './delete-accounts';
import { takeEmailThatWaits } from './email-quota';

const hour = 60 * 60 * 1000;
const day = 24 * hour;

/**
 * Notes that a person has used Techie, by whatever way: it keeps their account for 24 months more. It can be
 * called on every request, because it writes at most once an hour.
 */
export async function noteUse(database: Database, personId: string, now: Date): Promise<void> {
  await database
    .update(user)
    .set({ lastUsedAt: now, warnedAt: null, warnedOnDay: null })
    .where(and(eq(user.id, personId), lte(user.lastUsedAt, new Date(now.getTime() - hour))));
}

export type AccountWarning = {
  email: string;
  language: Language;
  timeZone: string;
  lastUsedAt: Date;
  /** The account is there at least until this moment. */
  deletedFrom: Date;
};

/** Sends one, and gives the moment when it left. If it is not certain that it did, it must fail. */
export type SendWarning = (warning: AccountWarning) => Promise<Date>;

/**
 * Writes to those whose account will have gone unused for 24 months in 30 days, once to each. The emails that
 * do not leave, or do not fit in the day, are for another day, and until then the account stays.
 */
export async function warnUnusedAccounts(
  { database, codes }: Pick<Auth, 'database' | 'codes'>,
  send: SendWarning,
  now: Date,
): Promise<{ warned: number; notSent: number }> {
  return database.transaction(async (lock) => {
    const count = { warned: 0, notSent: 0 };
    // Two at once would write twice to the same person. The rows stay free, so that everyone can use Techie meanwhile.
    const { rows } = await lock.execute(sql`select pg_try_advisory_xact_lock(hashtextextended('unused accounts', 0)) as mine`);
    if (!rows[0]?.mine) return count;

    // A warning from the future left while the clock was wrong, and its date was wrong too.
    await database
      .update(user)
      .set({ warnedAt: null, warnedOnDay: null })
      .where(gt(user.warnedAt, new Date(now.getTime() + day)));

    const unused = lte(user.lastUsedAt, warningDueAt(now));
    const due = await database
      .select()
      .from(user)
      .where(and(isNull(user.warnedAt), unused))
      // In any order, so that addresses that always fail do not take the turn of the others for ever.
      .orderBy(sql`random()`)
      .limit(codes.warningsPerDay);

    for (const { id, email, language, timeZone, lastUsedAt } of due) {
      if (!(await takeEmailThatWaits(database, codes, 'unused-account', now))) break;
      let left: Date;
      try {
        left = await send({ email, language, timeZone, lastUsedAt, deletedFrom: deletedFrom(now) });
      } catch {
        count.notSent++;
        continue;
      }
      await database
        .update(user)
        .set({
          warnedAt: left > now ? left : now,
          warnedOnDay: sql`coalesce((select ${runningDays.days} from ${runningDays}), 0)`,
        })
        // They may have used it while the email was leaving.
        .where(and(eq(user.id, id), unused));
      count.warned++;
    }
    return count;
  });
}

/**
 * Deletes the accounts that nobody has used for 24 months, and whose warning left at least 30 days ago. Techie
 * must also have been running on 30 days since then: whoever could not come in keeps the account. All of it is
 * asked in the same step that deletes, so a use in the last moment keeps it too. Says how many there were.
 */
export async function deleteUnusedAccounts(database: Database, now: Date): Promise<number> {
  const unused = and(
    lte(user.lastUsedAt, unusedAt(now)),
    lte(user.warnedAt, new Date(now.getTime() - daysOfWarning * day)),
    sql`${user.warnedOnDay} + ${daysOfWarning} <= (select ${runningDays.days} from ${runningDays})`,
  );
  return deleteAccounts(database, unused!);
}

import { gt, lte, or, sql } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { runningDays } from '@/database/schema';

const day = 24 * 60 * 60 * 1000;

/**
 * Whether a new day of work starts, which happens once every 24 hours however often it is asked.
 *
 * It also counts the day. If the clock jumps, or the computer was off, all of that time counts as one day.
 */
export async function startDay(database: Database, now: Date): Promise<boolean> {
  const { countedAt, days } = runningDays;
  const started = await database
    .insert(runningDays)
    .values({ days: 1, countedAt: now })
    .onConflictDoUpdate({
      target: runningDays.id,
      set: { days: sql`${days} + 1`, countedAt: now },
      setWhere: or(lte(countedAt, new Date(now.getTime() - day)), gt(countedAt, new Date(now.getTime() + day))),
    })
    .returning({ days });
  return started.length > 0;
}

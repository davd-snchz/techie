import { and, eq, isNull, lt, or } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity, user } from '@/database/schema';
import { nextToPass, passedSince, type Passed } from '@/rules/passed';
import { fromRow, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type SinceVisit = {
  /** The first one to pass goes first. */
  passed: Passed<Opportunity>[];
  /** When another one is going to. */
  next: Date | null;
};

/**
 * What has passed since the person last visited the Galaxy, from any device. Asking is not a visit: it counts with
 * `noteGalaxyVisit`, once they have seen it.
 */
export async function passedSinceVisit(database: Database, person: Person, now: Date): Promise<SinceVisit> {
  const [visited] = await database.select({ at: user.lastGalaxyVisitAt }).from(user).where(eq(user.id, person.id));
  const rows = await database.select().from(opportunity).where(eq(opportunity.userId, person.id));
  const opportunities = rows.map((row) => ({ ...fromRow(row), createdAt: row.createdAt }));
  return {
    passed: passedSince(opportunities, visited?.at ?? null, now, person.timeZone),
    next: nextToPass(opportunities, now, person.timeZone),
  };
}

/** The person has seen the Galaxy as it was at a moment. With several devices, the latest moment is the one that stays. */
export async function noteGalaxyVisit(database: Database, person: Person, seenAt: Date, now: Date): Promise<void> {
  const at = seenAt < now ? seenAt : now;
  await database
    .update(user)
    .set({ lastGalaxyVisitAt: at })
    .where(and(eq(user.id, person.id), or(isNull(user.lastGalaxyVisitAt), lt(user.lastGalaxyVisitAt, at))));
}

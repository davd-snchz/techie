import { eq } from 'drizzle-orm';
import { user } from '@/database/schema';
import { inDatabase } from './database';

/** When a person last visited the Galaxy, on any device. */
export const lastVisitOf = (email: string) =>
  inDatabase(async (database) => (await database.select({ at: user.lastGalaxyVisitAt }).from(user).where(eq(user.email, email)))[0]!.at);

/** As if the last visit of a person had been at a moment. */
export const visitedOn = (email: string, at: Date) =>
  inDatabase(async (database) => void (await database.update(user).set({ lastGalaxyVisitAt: at }).where(eq(user.email, email))));

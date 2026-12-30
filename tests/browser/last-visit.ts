import { eq } from 'drizzle-orm';
import { openDatabase, type Database } from '@/database/client';
import { user } from '@/database/schema';

/** When a person last visited the Galaxy, on any device. */
export const lastVisitOf = (email: string) =>
  asked(async (database) => (await database.select({ at: user.lastGalaxyVisitAt }).from(user).where(eq(user.email, email)))[0]!.at);

/** As if the last visit of a person had been at a moment. */
export const visitedOn = (email: string, at: Date) =>
  asked(async (database) => void (await database.update(user).set({ lastGalaxyVisitAt: at }).where(eq(user.email, email))));

async function asked<Answer>(ask: (database: Database) => Promise<Answer>): Promise<Answer> {
  const database = openDatabase(`postgres://test:test@localhost:${process.env.POSTGRES_TEST_PORT}/test`);
  try {
    return await ask(database);
  } finally {
    await database.$client.end();
  }
}

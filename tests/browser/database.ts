import { openDatabase, type Database } from '@/database/client';
import { postgresUrlAt } from '../postgres';

/** The database that the browser tests share. */
export const testDatabaseUrl = () => postgresUrlAt(Number(process.env.POSTGRES_TEST_PORT));

/** Asks it something, or changes something in it, behind the back of the app. */
export async function inDatabase<Answer>(ask: (database: Database) => Promise<Answer>): Promise<Answer> {
  const database = openDatabase(testDatabaseUrl());
  try {
    return await ask(database);
  } finally {
    await database.$client.end();
  }
}

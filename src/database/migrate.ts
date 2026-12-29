import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { openDatabase } from './client.ts';

/** Applies the migrations that the database at this address does not have yet. */
export async function migrateDatabase(url: string): Promise<void> {
  const database = openDatabase(url);
  try {
    await migrate(database, { migrationsFolder: path.resolve('migrations') });
  } finally {
    await database.$client.end();
  }
}

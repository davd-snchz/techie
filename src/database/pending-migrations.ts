import path from 'node:path';
import { sql } from 'drizzle-orm';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { Database } from './client.ts';

/**
 * Which migrations of this version the database does not have yet. It looks at what Drizzle looks at: a migration
 * waits if it is later than the last one applied. `all` is a new database, with nothing in it.
 */
export async function pendingMigrations(database: Database): Promise<'none' | 'some' | 'all'> {
  const { rows: [table] } = await database.execute(sql`select to_regclass('drizzle.__drizzle_migrations') as name`);
  if (!table?.name) return 'all';
  const { rows: [last] } = await database.execute(sql`select max(created_at) as moment from drizzle.__drizzle_migrations`);
  if (last?.moment == null) return 'all';
  const migrations = readMigrationFiles({ migrationsFolder: path.resolve('migrations') });
  return migrations.some(({ folderMillis }) => folderMillis > Number(last.moment)) ? 'some' : 'none';
}

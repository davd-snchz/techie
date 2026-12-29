import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { migrateDatabase } from '../src/database/migrate.ts';

/** Starts a real Postgres of its own, on a free port and with the migrations applied. */
export async function startPostgres() {
  const container = await new PostgreSqlContainer('postgres:18.7-alpine').start();
  const url = container.getConnectionUri();
  await migrateDatabase(url);
  return { url, stop: () => container.stop() };
}

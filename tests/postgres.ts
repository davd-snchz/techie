import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { migrateDatabase } from '../src/database/migrate.ts';

/** Starts a real Postgres of its own, with the migrations applied. Without a port, it takes a free one. */
export async function startPostgres(port?: number) {
  const postgres = new PostgreSqlContainer('postgres:18.7-alpine');
  const container = await (port ? postgres.withExposedPorts({ container: 5432, host: port }) : postgres).start();
  const url = container.getConnectionUri();
  await migrateDatabase(url);
  return { url, stop: () => container.stop() };
}

/** Where the one that was given a port answers, for another process that knows the port. */
export const postgresUrlAt = (port: number) => `postgres://test:test@localhost:${port}/test`;

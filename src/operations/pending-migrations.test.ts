import { sql } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { pendingMigrations } from '@/database/pending-migrations';
import { createTestDatabase } from '../../tests/operations/database';

test('a database that is up to date waits for no migration', async () => {
  expect(await pendingMigrations(await createTestDatabase())).toBe('none');
});

test('a database from before the last migration waits for it', async () => {
  const database = await createTestDatabase();
  await database.execute(sql`delete from drizzle.__drizzle_migrations where created_at = (select max(created_at) from drizzle.__drizzle_migrations)`);
  expect(await pendingMigrations(database)).toBe('some');
});

test('a database that a later version has migrated waits for nothing', async () => {
  const database = await createTestDatabase();
  await database.execute(sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('later', 9999999999999)`);
  expect(await pendingMigrations(database)).toBe('none');
});

test('a new database waits for all of them, and has nothing to lose', async () => {
  const database = await createTestDatabase();
  await database.execute(sql`drop schema drizzle cascade`);
  expect(await pendingMigrations(database)).toBe('all');
});

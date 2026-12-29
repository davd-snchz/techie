import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { inject, onTestFinished } from 'vitest';
import { openDatabase, type Database } from '@/database/client';

/** An empty, migrated database for the test that asks for it. */
export async function createTestDatabase(): Promise<Database> {
  const url = new URL(inject('postgresUrl'));
  const migrated = url.pathname.slice(1);
  const name = `test_${randomUUID().replaceAll('-', '')}`;

  // Postgres only copies a database that nobody is connected to.
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.href });
  await client.connect();
  await client.query(`create database ${name} template ${migrated}`);
  await client.end();

  url.pathname = `/${name}`;
  const database = openDatabase(url.href);
  onTestFinished(() => database.$client.end());
  return database;
}

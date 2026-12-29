import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import './query-failed.ts';
import * as schema from './schema.ts';

export type Database = ReturnType<typeof openDatabase>;

export function openDatabase(url: string) {
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5_000 });
  // Without a listener, a connection that drops while idle would stop the whole process.
  pool.on('error', (error) => console.error('An idle database connection was lost:', error.message));
  return drizzle({ client: pool, schema });
}

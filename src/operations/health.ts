import type { QueryConfig } from 'pg';
import type { Database } from '@/database/client';

/** `query_timeout` works for one query too, but the types of `pg` only know it for all of them. */
const question: QueryConfig & { query_timeout: number } = { text: 'select 1', query_timeout: 2_000 };

/** Whether Techie can work: its database answers, and soon. */
export async function isHealthy(database: Database): Promise<boolean> {
  try {
    await database.$client.query(question);
    return true;
  } catch {
    return false;
  }
}

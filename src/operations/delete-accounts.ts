import type { SQL } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { user } from '@/database/schema';
import type { Transaction } from './email-quota';

/**
 * Deletes these accounts and all that is in them, for good. Says how many there were.
 *
 * Every table that holds something of a person points at `user` with `onDelete: 'cascade'`, so all of it goes
 * in one step or none does.
 */
export async function deleteAccounts(database: Database | Transaction, which: SQL): Promise<number> {
  return (await database.delete(user).where(which)).rowCount ?? 0;
}

import { eq } from 'drizzle-orm';
import { user } from '@/database/schema';
import type { Transaction } from './email-quota';

/** Locks an account until the transaction ends. Says whether it still exists. */
export async function lockAccount(transaction: Transaction, userId: string): Promise<boolean> {
  const locked = await transaction.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('no key update');
  return locked.length > 0;
}

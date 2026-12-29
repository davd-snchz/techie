import { and, eq } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { session, user } from '@/database/schema';
import type { Transaction } from './email-quota';
import { sessionAsking } from './sign-in';

/** Who changes how they get into their account, with the email that it has at this moment. */
export type Owner = { id: string; email: string; sessionId: string };

/**
 * Runs something that changes how whoever is asking gets into their account. Those changes wait for each other,
 * so the second one sees what the first one did: if it closed this session, nothing runs and the answer is null.
 */
export async function onOwnAccount<Result>(
  auth: Auth,
  headers: Headers,
  run: (transaction: Transaction, owner: Owner) => Promise<Result>,
): Promise<Result | null> {
  const asking = await sessionAsking(auth, headers);
  if (!asking) return null;
  const { person, sessionId } = asking;

  return auth.database.transaction(async (transaction) => {
    const [own] = await transaction.select({ email: user.email }).from(user).where(eq(user.id, person.id)).for('update');
    const open = await transaction.$count(session, and(eq(session.id, sessionId), eq(session.userId, person.id)));
    return own && open > 0 ? run(transaction, { id: person.id, email: own.email, sessionId }) : null;
  });
}

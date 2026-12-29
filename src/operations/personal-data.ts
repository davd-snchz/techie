import { APIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { user } from '@/database/schema';
import { personAsking, signOut } from './sign-in';

export type DeletedAccount =
  /** The cookies tell the browser to forget its session. */
  | { is: 'deleted'; cookies: string[] }
  | { is: 'signed-out' }
  /** They signed in too long ago, and must do it again. */
  | { is: 'not-recent' }
  /** They signed in to another account after they were asked. */
  | { is: 'another-account' };

/** Whether this session began less than 10 minutes ago. Using it later does not count. */
export async function signedInRecently({ better }: Auth, headers: Headers): Promise<boolean> {
  try {
    return (await better.api.recentSession({ headers, query: { disableRefresh: true } })).recent;
  } catch (error) {
    if (error instanceof APIError && (error.statusCode === 401 || error.statusCode === 403)) return false;
    throw error;
  }
}

/**
 * Deletes the account of whoever is asking and all that is theirs, at once and for good. `confirmed` is the id
 * of the account that they were asked about.
 *
 * Every table that holds something of a person points at `user` with `onDelete: 'cascade'`, so all of it goes
 * in one step or none does.
 */
export async function deleteAccount(auth: Auth, headers: Headers, confirmed: string): Promise<DeletedAccount> {
  const person = await personAsking(auth, headers);
  if (!person) return { is: 'signed-out' };
  if (person.id !== confirmed) return { is: 'another-account' };
  if (!(await signedInRecently(auth, headers))) return { is: 'not-recent' };

  await auth.database.delete(user).where(eq(user.id, person.id));
  return { is: 'deleted', cookies: await signOut(auth, headers) };
}

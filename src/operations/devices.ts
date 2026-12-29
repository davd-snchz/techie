import { and, eq, ne } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { session } from '@/database/schema';
import { deviceOf, type Device } from '@/rules/device';
import { sessionAsking } from './sign-in';

export type SignedInDevice = Device & {
  id: string;
  signedInAt: Date;
  /** Give or take an hour. */
  lastUsedAt: Date;
  /** The one that is asking. */
  current: boolean;
};

/** Where whoever is asking is signed in: this device first, and then the ones used last. */
export async function devices(auth: Auth, headers: Headers): Promise<SignedInDevice[] | null> {
  const asking = await sessionAsking(auth, headers);
  if (!asking) return null;

  // Better Auth knows which ones are over, with the clock it wrote them with.
  const { internalAdapter } = await auth.better.$context;
  const open = await internalAdapter.listSessions(asking.person.id, { onlyActiveSessions: true });
  return open
    .map(({ id, userAgent, createdAt, updatedAt }) => ({
      id,
      ...deviceOf(userAgent ?? null),
      signedInAt: createdAt,
      lastUsedAt: updatedAt,
      current: id === asking.sessionId,
    }))
    .sort((one, other) => Number(other.current) - Number(one.current) || +other.lastUsedAt - +one.lastUsedAt);
}

/** Signs out one of the devices of whoever is asking. If it is not theirs, or is already out, nothing changes. */
export async function signOutDevice(auth: Auth, headers: Headers, id: string): Promise<'changed' | 'signed-out'> {
  const asking = await sessionAsking(auth, headers);
  if (!asking) return 'signed-out';
  await auth.database.delete(session).where(and(eq(session.id, id), eq(session.userId, asking.person.id)));
  return 'changed';
}

/** Signs out all the devices of whoever is asking, except this one. */
export async function signOutOthers(auth: Auth, headers: Headers): Promise<'changed' | 'signed-out'> {
  const asking = await sessionAsking(auth, headers);
  if (!asking) return 'signed-out';
  await auth.database.delete(session).where(and(eq(session.userId, asking.person.id), ne(session.id, asking.sessionId)));
  return 'changed';
}

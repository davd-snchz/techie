import { appDatabase } from '@/database/app';
import { createAuth } from './auth';

const kept = globalThis as typeof globalThis & { techieAuth?: ReturnType<typeof createAuth> };

/** Made on first use: creating it writes to the database, and `next build` has none. */
export function appAuth() {
  return (kept.techieAuth ??= createAuth(appDatabase()));
}

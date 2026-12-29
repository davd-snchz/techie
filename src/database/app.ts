import { openDatabase, type Database } from './client';

// Kept in `globalThis` because `next dev` loads this module again after each change.
const kept = globalThis as typeof globalThis & { techieDatabase?: Database };

/** The database of the running app, opened the first time an edge needs it. */
export function appDatabase(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return (kept.techieDatabase ??= openDatabase(url));
}

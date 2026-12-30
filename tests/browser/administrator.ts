import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { testDatabaseUrl } from './database';

/** Gives an account the mark of the Administrator with the command of the server, the only way there is. */
export async function setAdministrator(email: string): Promise<void> {
  const env = { ...process.env, DATABASE_URL: testDatabaseUrl() };
  await promisify(execFile)(process.execPath, ['scripts/administrator.ts', 'give', email], { env });
}

import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';
import { askForWork } from './actions';

/** Solves what Techie asks before it sends a code. Without a solution no code is sent, and the page says so. */
export async function doWork(): Promise<string> {
  const challenge = await askForWork();
  return JSON.stringify({ challenge, solution: await solveChallenge({ challenge, deriveKey }) });
}

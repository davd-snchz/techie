import { createHmac } from 'node:crypto';

/** Hashes that nobody can repeat without the secret. The parts are kept apart: `a, bc` is not `ab, c`. */
export function keyedHash(secret: string) {
  return (...parts: string[]) => createHmac('sha256', secret).update(JSON.stringify(parts)).digest('base64url');
}

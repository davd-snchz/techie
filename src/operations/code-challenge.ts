import { createChallenge, randomInt, verifySolution, type Challenge, type Payload } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import * as z from 'zod';
import type { Auth } from '@/auth/auth';

const minute = 60 * 1000;

/** The work, from ALTCHA, that a browser must do before it is sent a code. For a person it is less than a second. */
export async function codeChallenge(auth: Auth, now: Date): Promise<Challenge> {
  const { work } = auth.codes;
  return createChallenge({
    algorithm: 'PBKDF2/SHA-256',
    cost: 5000,
    counter: randomInt(work, Math.ceil(work / 2)),
    // Our own, because ALTCHA compares its `expiresAt` with the clock of the system.
    data: { until: now.getTime() + 10 * minute },
    deriveKey,
    ...secrets(auth),
  });
}

const done = z.object({
  challenge: z.object({ parameters: z.looseObject({ data: z.object({ until: z.number() }) }), signature: z.string() }),
  solution: z.object({ counter: z.number(), derivedKey: z.string() }),
});

/** Which challenge has been solved, or null if it has not or is too old. Whoever asks makes sure it is used once. */
export async function solvedChallenge(auth: Auth, work: string, now: Date): Promise<string | null> {
  try {
    const { challenge, solution } = done.parse(JSON.parse(work)) as Payload & z.infer<typeof done>;
    const { verified } = await verifySolution({ challenge, solution, deriveKey, ...secrets(auth) });
    return verified && now.getTime() < challenge.parameters.data.until ? challenge.signature : null;
  } catch {
    return null;
  }
}

const secrets = ({ hash }: Auth) => ({
  hmacSignatureSecret: hash('challenge'),
  hmacKeySignatureSecret: hash('solution of a challenge'),
});

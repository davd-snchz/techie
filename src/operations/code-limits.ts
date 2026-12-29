import { constantTimeEqual } from 'better-auth/crypto';
import { and, eq, gt, lte, sql } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { codeRequest } from '@/database/schema';

const day = 24 * 60 * 60 * 1000;

/**
 * How many codes can be sent for one address. Each code can be tried three times, so this is also what
 * bounds guessing: from 20 codes a day, a stranger has 60 guesses in a million.
 */
const limits = [{ within: day, atMost: 20 }];
const longest = Math.max(...limits.map(({ within }) => within));

/**
 * Notes that a browser asks for a code, unless there have been too many.
 *
 * The browsers that have never signed in to an address share its limit. One that has keeps a proof of it,
 * `known`, and has a limit of its own, so whoever uses up the shared one does not leave that person out.
 */
export async function takeCodeRequest(
  { database, hash }: Auth,
  asked: { email: string; browser: string; known: string | undefined; now: Date },
): Promise<boolean> {
  const { email, browser, known, now } = asked;
  const isKnown = known !== undefined && constantTimeEqual(known, knownBrowser({ hash }, email, browser));
  const askedBy = isKnown ? hash('codes for', email, browser) : hash('codes for', email);
  const before = (milliseconds: number) => new Date(now.getTime() - milliseconds);

  return database.transaction(async (transaction) => {
    // One at a time for each limit, or several at once would all see room for one more.
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${askedBy}, 0))`);
    await transaction.delete(codeRequest).where(lte(codeRequest.askedAt, before(longest)));

    for (const { within, atMost } of limits) {
      const times = await transaction.$count(
        codeRequest,
        and(eq(codeRequest.askedBy, askedBy), gt(codeRequest.askedAt, before(within))),
      );
      if (times >= atMost) return false;
    }
    await transaction.insert(codeRequest).values({ askedBy, askedAt: now });
    return true;
  });
}

/** The proof that a browser has signed in to an address. It opens nothing: it only gives it its own limit. */
export function knownBrowser({ hash }: Pick<Auth, 'hash'>, email: string, browser: string): string {
  return hash('signed in', email, browser);
}

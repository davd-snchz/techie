import { constantTimeEqual } from 'better-auth/crypto';
import { getIP } from 'better-auth/api';
import { and, eq, gt, lte } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { codeRequest, user } from '@/database/schema';
import { countEmail, emailsSent, oneEmailAtATime, type Alert, type Transaction } from './email-quota';

const minute = 60 * 1000;
const hour = 60 * minute;
const day = 24 * hour;

export type Asked = {
  email: string;
  browser: string;
  /** What signing in to the address left in this browser. */
  known: string | undefined;
  /** What opening the link of an email to the address left in this browser. */
  pass: string | undefined;
  /** The challenge that it has solved. */
  challenge: string;
  headers: Headers;
  now: Date;
  /** Whoever asks is inside their account, so theirs is a code for someone with an account, whatever the address. */
  byAccount?: boolean;
};

export type Refused =
  /** The challenge has already been worth a code. */
  | 'no-work'
  /** Less than a minute since the last one. */
  | 'wait'
  | 'too-many'
  /** The last emails of the day are for who proves that the address is theirs. */
  | 'few-left'
  | 'none-left';

export type Taken = {
  /** The day has few emails left, so only accounts get a code, and the answer must not tell which ones. */
  onlyAccounts: boolean;
  /** Whether this one leaves. */
  leaves: boolean;
  alert: Alert | null;
};

type Limit = { askedBy: string; within: number; atMost: number; refusal: Refused };

/**
 * Notes that a browser asks for a code, unless there have been too many or few emails are left.
 *
 * If all who ask for an address shared one limit, anyone could use it up and lock its owner out. So there are
 * three ways to ask, each with its own limits, and a stranger only reaches the last one:
 *
 * 1. From a browser that has signed in to the address.
 * 2. From one where a link has been opened that only arrives in the emails to that address.
 * 3. From any other. Here who asks from one IP does not count for the rest, up to a total for each day. When a
 *    bot with many IPs reaches it, its own emails have already given the owner the link of the second way.
 *
 * A code can be tried three times, so with the usual limits strangers have 30 guesses in a million each day.
 */
export async function takeCodeRequest(auth: Auth, asked: Asked): Promise<Taken | Refused> {
  const { hash, codes } = auth;
  const { email, now } = asked;
  const limit = (within: number, atMost: number, ...sharedBy: string[]): Limit => ({
    askedBy: hash('codes for', ...sharedBy),
    within,
    atMost,
    refusal: within === minute ? 'wait' : 'too-many',
  });
  const each = (...sharedBy: string[]) => [limit(hour, codes.perHour, ...sharedBy), limit(minute, codes.perMinute, ...sharedBy)];
  const once: Limit = { askedBy: hash('challenge', asked.challenge), within: day, atMost: 1, refusal: 'no-work' };
  const ip = getIP(asked.headers, auth.better.options) ?? 'unknown';

  const owner = [
    isProof(asked.known, knownBrowser(auth, email, asked.browser)) && 'signed in',
    isProof(asked.pass, addressPass(auth, email)) && 'link',
  ].filter((way) => way !== false);
  const ways = owner.map((way) => [once, limit(day, codes.perDay, way, email), ...each(way, email)]);
  const stranger = [
    once,
    limit(day, codes.perDay, 'anyone', email),
    limit(hour, codes.perVisitorHour, 'ip', ip),
    ...each('anyone', email, ip),
  ];

  return auth.database.transaction(async (transaction) => {
    await oneEmailAtATime(transaction);
    await transaction.delete(codeRequest).where(lte(codeRequest.askedAt, new Date(now.getTime() - day)));

    let refused: Refused | null = null;
    let limits: Limit[] = [];
    for (limits of ways.length > 0 ? ways : [stranger]) {
      refused = await overLimit(transaction, limits, now);
      if (refused !== 'too-many') break;
    }
    if (refused) return refused;

    const used = ((await emailsSent(transaction, now)) * 100) / codes.emailsPerDay;
    if (used >= 100) return 'none-left';
    if (used >= codes.almostOutAt && owner.length === 0) return 'few-left';

    const onlyAccounts = !asked.byAccount && used >= codes.onlyAccountsAt;
    const leaves = !onlyAccounts || (await transaction.$count(user, eq(user.email, email))) > 0;
    const askedBy = [...new Set(limits.map((one) => one.askedBy))];
    await transaction.insert(codeRequest).values(askedBy.map((one) => ({ askedBy: one, askedAt: now })));
    return { onlyAccounts, leaves, alert: leaves ? await countEmail(transaction, auth, now) : null };
  });
}

async function overLimit(transaction: Transaction, limits: Limit[], now: Date): Promise<Refused | null> {
  for (const { askedBy, within, atMost, refusal } of limits) {
    const since = new Date(now.getTime() - within);
    const times = await transaction.$count(codeRequest, and(eq(codeRequest.askedBy, askedBy), gt(codeRequest.askedAt, since)));
    if (times >= atMost) return refusal;
  }
  return null;
}

/** The proof that a browser has signed in to an address. It opens nothing: it only gives it limits of its own. */
export function knownBrowser({ hash }: Pick<Auth, 'hash'>, email: string, browser: string): string {
  return hash('signed in', email, browser);
}

/** The same for whoever reads the emails to an address. It travels in the link of each one. */
export function addressPass({ hash }: Pick<Auth, 'hash'>, email: string): string {
  return hash('reads the emails of', email);
}

const isProof = (given: string | undefined, right: string) => given !== undefined && constantTimeEqual(given, right);

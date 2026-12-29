import { randomBytes, randomInt } from 'node:crypto';
import { constantTimeEqual } from 'better-auth/crypto';
import { and, eq, gt, lte } from 'drizzle-orm';
import { codeTries, type Auth } from '@/auth/auth';
import { verification } from '@/database/schema';
import { addressPass, takeCodeRequest, type Asked, type Refused } from './code-limits';
import { solvedChallenge } from './code-challenge';
import { sendAlert, type Transaction } from './email-quota';
import { onOwnAccount } from './own-account';
import { sessionAsking, type CodeMail } from './sign-in';

const minute = 60 * 1000;
const codeLasts = 10 * minute;
const proofLasts = 30 * minute;

/**
 * What changes who can get into an account. An open session is not enough for it, because it may be stolen: the
 * person first proves who they are, with a code to their email or with a Google account that is already linked.
 */
export type Purpose = 'change-email' | 'link-google';

type Asking = Omit<Asked, 'challenge' | 'email' | 'byAccount'> & { work: string };

export type EnteredProof =
  /** `proof` is what the change asks for. Whoever copied the browser before this moment does not have it. */
  | { is: 'proved'; proof: string }
  | { is: 'wrong'; triesLeft: number }
  | { is: 'over' }
  | { is: 'signed-out' };

/** Sends a code to the email of whoever is asking, for them to prove who they are. */
export async function askToProve(
  auth: Auth,
  asked: Asking & { purpose: Purpose },
  mail: CodeMail,
): Promise<'sent' | 'signed-out' | Refused> {
  const asking = await sessionAsking(auth, asked.headers);
  if (!asking) return 'signed-out';
  const { id, email } = asking.person;
  return sendCodeFor(auth, codeToProve(auth, asked, { id, email }), { ...asked, email }, mail);
}

/** Tries that code. */
export async function enterProof(
  auth: Auth,
  given: { purpose: Purpose; code: string; browser: string; headers: Headers; now: Date },
): Promise<EnteredProof> {
  const entered = await onOwnAccount(auth, given.headers, async (transaction, owner): Promise<EnteredProof> => {
    const tried = await tryCode(auth, transaction, codeToProve(auth, given, owner), { ...given, email: owner.email });
    return tried === 'right' ? { is: 'proved', proof: await keepProof(auth, transaction, given, owner) } : tried;
  });
  return entered ?? { is: 'signed-out' };
}

/** Whether whoever is asking has proved who they are for this, in this browser, less than half an hour ago. */
export async function hasProved(
  auth: Auth,
  given: { purpose: Purpose; proof: string; browser: string; headers: Headers; now: Date },
): Promise<boolean> {
  const asking = await sessionAsking(auth, given.headers);
  return asking !== null && (await proofOf(auth, auth.database, given, asking.person)) !== null;
}

type Whose = { id: string; email: string };
type For = { purpose: Purpose; browser: string };

/**
 * Codes and proofs are kept in `verification`, as Better Auth does, under a name that only whoever may use them
 * can say again. It has the email of the account in it, so changing the email leaves the ones of before useless.
 */
const codeToProve = ({ hash }: Auth, { purpose, browser }: For, { id, email }: Whose) =>
  hash('code to prove', purpose, id, email, browser);
const nameOfProof = ({ hash }: Auth, { purpose, browser }: For, { id, email }: Whose, proof: string) =>
  hash('proof', purpose, id, email, browser, proof);

/** Keeps that a person has proved who they are. Gives what their browser needs to say so. */
export async function keepProof(auth: Auth, transaction: Transaction, given: For & { now: Date }, owner: Whose): Promise<string> {
  const proof = randomBytes(32).toString('base64url');
  await keep(transaction, nameOfProof(auth, given, owner, proof), 'proved', given.now, proofLasts);
  return proof;
}

/** The name of a proof that can still be used, or null. Whoever uses it for the change calls `forget`. */
export async function proofOf(
  auth: Auth,
  database: Pick<Transaction, '$count'>,
  given: For & { proof: string; now: Date },
  owner: Whose,
): Promise<string | null> {
  const name = nameOfProof(auth, given, owner, given.proof);
  const valid = and(eq(verification.id, name), gt(verification.expiresAt, given.now));
  return (await database.$count(verification, valid)) > 0 ? name : null;
}

export async function forget(transaction: Transaction, name: string): Promise<void> {
  await transaction.delete(verification).where(eq(verification.id, name));
}

/** Sends a code that is kept under this name, instead of the one that was there. It has the limits of any code. */
export async function sendCodeFor(auth: Auth, name: string, asked: Asking & { email: string }, mail: CodeMail): Promise<'sent' | Refused> {
  const { email, now } = asked;
  const challenge = await solvedChallenge(auth, asked.work, now);
  if (!challenge) return 'no-work';
  const taken = await takeCodeRequest(auth, { ...asked, challenge, byAccount: true });
  if (typeof taken === 'string') return taken;
  sendAlert(auth, taken.alert, mail);

  const code = String(randomInt(1_000_000)).padStart(6, '0');
  await auth.database.transaction(async (transaction) => {
    await transaction.delete(verification).where(lte(verification.expiresAt, now));
    await keep(transaction, name, `${hashOf(auth, name, email, code)}:0`, now, codeLasts);
  });
  await mail.sendCode(email, { code, pass: addressPass(auth, email) });
  return 'sent';
}

/** Tries the code that was sent to an email and kept under this name. Right or used up, it is gone. */
export async function tryCode(
  auth: Auth,
  transaction: Transaction,
  name: string,
  given: { email: string; code: string; now: Date },
): Promise<'right' | { is: 'wrong'; triesLeft: number } | { is: 'over' }> {
  const [kept] = await transaction
    .select()
    .from(verification)
    .where(and(eq(verification.id, name), gt(verification.expiresAt, given.now)))
    .for('update');
  if (!kept) return { is: 'over' };

  const [right = '', tries] = kept.value.split(':');
  if (constantTimeEqual(hashOf(auth, name, given.email, given.code.replace(/\s/g, '')), right)) {
    await forget(transaction, name);
    return 'right';
  }
  const triesLeft = codeTries - Number(tries) - 1;
  if (triesLeft <= 0) await forget(transaction, name);
  else await transaction.update(verification).set({ value: `${right}:${codeTries - triesLeft}` }).where(eq(verification.id, name));
  return { is: 'wrong', triesLeft };
}

const hashOf = ({ hash }: Auth, name: string, email: string, code: string) => hash('code', name, email, code);

/** The name is also the `id`, so there is never more than one. */
async function keep(transaction: Transaction, name: string, value: string, now: Date, lasts: number): Promise<void> {
  const row = { value, expiresAt: new Date(now.getTime() + lasts), createdAt: now, updatedAt: now };
  await transaction
    .insert(verification)
    .values({ id: name, identifier: name, ...row })
    .onConflictDoUpdate({ target: verification.id, set: row });
}

import { eq } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { session, user } from '@/database/schema';
import { emailAddress } from '@/rules/email';
import { knownBrowser, type Asked, type Refused } from './code-limits';
import { countEmail, oneEmailAtATime, sendAlert, type Alert, type AlertMail, type Transaction } from './email-quota';
import { hasGoogle } from './google';
import { onOwnAccount } from './own-account';
import { forget, proofOf, sendCodeFor, tryCode } from './proof';
import { alreadyUsed, sessionAsking, type CodeMail } from './sign-in';

const purpose = 'change-email';

/** The code to a new address belongs to one proof, so asking for another address leaves the first code useless. */
const codeToNewEmail = ({ hash }: Auth, proof: string) => hash('code to the new email', proof);

/**
 * Sends a code to the address that whoever is asking wants. `proof` is what `enterProof` gave. It never says
 * whether the address has an account.
 */
export async function askForNewEmail(
  auth: Auth,
  asked: Omit<Asked, 'challenge' | 'byAccount'> & { proof: string; work: string },
  mail: CodeMail,
): Promise<'sent' | 'not-an-email' | 'same' | 'not-proved' | 'signed-out' | Refused> {
  const asking = await sessionAsking(auth, asked.headers);
  if (!asking) return 'signed-out';
  const proof = await proofOf(auth, auth.database, { ...asked, purpose }, asking.person);
  if (!proof) return 'not-proved';
  const email = emailAddress(asked.email);
  if (!email) return 'not-an-email';
  if (email === asking.person.email) return 'same';
  return sendCodeFor(auth, codeToNewEmail(auth, proof), { ...asked, email }, mail);
}

/** What the edge does for `changeEmail`. */
export type ChangeMail = AlertMail & {
  /** Tells an address that it is no longer the one of an account. */
  emailChanged: (account: OldEmail) => Promise<void>;
  wait: (milliseconds: number) => Promise<void>;
};

const minute = 60 * 1000;
/** How long to wait before telling the old address again, each time that the server refuses it. */
const waits = [minute, 10 * minute, 60 * minute];

/** `opensWithGoogle` says whether the person can still get in without the new address. */
type OldEmail = { email: string; publicName: string; opensWithGoogle: boolean };

export type ChangedEmail =
  /** The browser has a new session, and the proof that it has signed in to the new address. */
  | { is: 'changed'; cookies: string[]; known: string }
  | { is: 'wrong'; triesLeft: number }
  | { is: 'over' }
  /** Another account has the address. Whoever is asking has just proved that they read its emails. */
  | { is: 'taken' }
  | { is: 'not-proved' }
  | { is: 'signed-out' };

type Changed = { is: 'changed'; userId: string; old: OldEmail; alert: Alert | null };

/**
 * Changes the email of whoever is asking, with the code that was sent to the new one. Every session is closed, and
 * this browser gets a new one, so a copy of the one it had is closed too. The old address is told.
 */
export async function changeEmail(
  auth: Auth,
  given: { email: string; code: string; proof: string; browser: string; headers: Headers; now: Date },
  mail: ChangeMail,
): Promise<ChangedEmail> {
  const email = emailAddress(given.email);
  if (!email) return { is: 'over' };
  const { now } = given;

  const result = await onOwnAccount(auth, given.headers, async (transaction, owner): Promise<Changed | ChangedEmail> => {
    const proof = await proofOf(auth, transaction, { ...given, purpose }, owner);
    if (!proof) return { is: 'not-proved' };
    const tried = await tryCode(auth, transaction, codeToNewEmail(auth, proof), { ...given, email });
    if (tried !== 'right') return tried;

    const publicName = await giveEmail(transaction, owner.id, email, now);
    if (publicName === null) return { is: 'taken' };
    await forget(transaction, proof);
    await transaction.delete(session).where(eq(session.userId, owner.id));

    // It leaves even if the emails of the day are over: it may be the only sign that someone took the account.
    await oneEmailAtATime(transaction);
    const alert = await countEmail(transaction, auth, now, 'email-changed');
    const opensWithGoogle = await hasGoogle(transaction, owner.id);
    return { is: 'changed', userId: owner.id, old: { email: owner.email, publicName, opensWithGoogle }, alert };
  });
  if (!result) return { is: 'signed-out' };
  if (!('userId' in result)) return result;

  mail.afterAnswering(() => tellOldAddress(result.old, mail));
  sendAlert(auth, result.alert, mail);
  const { headers } = await auth.better.api.openSession({
    body: { userId: result.userId },
    headers: given.headers,
    returnHeaders: true,
  });
  return { is: 'changed', cookies: headers.getSetCookie(), known: knownBrowser(auth, email, given.browser) };
}

/** Nobody else would tell them, so it insists for a while. If Techie stops meanwhile, the message is lost. */
async function tellOldAddress(old: OldEmail, mail: ChangeMail): Promise<void> {
  for (const wait of waits) {
    try {
      return await mail.emailChanged(old);
    } catch {
      await mail.wait(wait);
    }
  }
  await mail.emailChanged(old);
}

/** Gives the Public Name of the account, or null if another one has the address. The database has the last word. */
async function giveEmail(transaction: Transaction, userId: string, email: string, now: Date): Promise<string | null> {
  try {
    // A step of its own, because what Postgres refuses would undo the rest, and the code has been used.
    return await transaction.transaction(async (step) => {
      const [changed] = await step
        .update(user)
        .set({ email, emailVerified: true, updatedAt: now })
        .where(eq(user.id, userId))
        .returning({ publicName: user.publicName });
      return changed!.publicName;
    });
  } catch (error) {
    if (alreadyUsed(error) === 'user_email_unique') return null;
    throw error;
  }
}

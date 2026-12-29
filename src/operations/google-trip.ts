import { isAPIError } from 'better-auth/api';
import * as z from 'zod';
import type { Auth } from '@/auth/auth';
import { google } from '@/auth/google';
import { sealHeldAccount, sealUnprovedGoogle } from '@/auth/held-account';
import { emailAddress } from '@/rules/email';
import { googleVouchesFor } from '@/rules/google';
import { knownBrowser } from './code-limits';
import { hasGoogle, joinGoogle, linkGoogle, ownerOf } from './google';
import { onOwnAccount } from './own-account';
import { forget, keepProof, proofOf, purposes, type Purpose } from './proof';
import { sessionAsking, type SignedIn } from './sign-in';

/**
 * What someone inside their account goes to Google for: to prove who they are with one that is already linked, or
 * to link another. Without an errand, they go to sign in.
 */
export type Errand = { does: 'prove'; purpose: Purpose } | { does: 'link' };

/** The errand travels sealed with the rest of what waits for Google, and says whose account it is for. */
const sealedErrand = z
  .discriminatedUnion('does', [
    z.object({ does: z.literal('prove'), purpose: z.enum(purposes), personId: z.string() }),
    z.object({ does: z.literal('link'), personId: z.string() }),
  ])
  .optional();
type SealedErrand = NonNullable<z.infer<typeof sealedErrand>>;

/** Where to send the browser so that Google says who the person is. `next` is where they were going. */
export async function startGoogle(
  auth: Auth,
  asked: { next: string; errand?: Errand | undefined; headers: Headers },
): Promise<{ address: string; cookies: string[] }> {
  const asking = asked.errand && (await sessionAsking(auth, asked.headers));
  if (asked.errand && !asking) throw new Error('An errand at Google needs a session');
  const { response, headers } = await auth.better.api.signInSocial({
    body: {
      provider: google,
      callbackURL: asked.next,
      disableRedirect: true,
      ...(asking && { additionalData: { errand: { ...asked.errand, personId: asking.person.id } } }),
    },
    headers: asked.headers,
    returnHeaders: true,
  });
  if (!response.url) throw new Error('Google has no address');
  return { address: response.url, cookies: headers.getSetCookie() };
}

export type GoogleAnswer = { next: string; cookies: string[] } & (
  | SignedIn
  /** The email is proved and has no account. `held` is what `createAccount` needs to finish it. */
  | { is: 'new'; held: string }
  /** Google does not vouch for the email. `google` is what `enterCode` needs to link it once a code proves it. */
  | { is: 'not-vouched'; email: string; google: string }
  /** They changed their mind at Google. */
  | { is: 'cancelled'; signingIn: boolean }
  | { is: 'failed'; signingIn: boolean }
  | ErrandDone
);

type ErrandDone =
  /** `proof` is what the change asks for, as the one of `enterProof`. */
  | { is: 'proved'; purpose: Purpose; proof: string }
  /** They came back with a Google account that is not linked to theirs, so it proves nothing. */
  | { is: 'other-google' }
  | { is: 'linked' }
  | { is: 'already-linked' }
  /** It opens another account, and stays there. */
  | { is: 'of-another' }
  | { is: 'not-proved' }
  | { is: 'signed-out' };

type Given = {
  answer: { state?: string; code?: string; error?: string };
  browser: string;
  /** What proving who they are left in this browser, to link an account. */
  proof: string;
  headers: Headers;
  now: Date;
};

/** Reads what Google answers when the person comes back, and does what they went for. */
export async function finishGoogle(auth: Auth, given: Given): Promise<GoogleAnswer> {
  const read = await readAnswer(auth, given);
  if (!read) return { is: 'failed', signingIn: true, next: '/', cookies: [] };

  const { person, cancelled, next, cookies } = read;
  const errand = sealedErrand.parse(read.errand);
  const signingIn = !errand;
  if (cancelled) return { is: 'cancelled', signingIn, next, cookies };
  if (!person) return { is: 'failed', signingIn, next, cookies };
  if (errand) return { ...(await runErrand(auth, given, errand, person.sub)), next, cookies };

  const email = emailAddress(person.email);
  if (!email) return { is: 'failed', signingIn, next, cookies };

  const googleSub = person.sub;
  let userId = await ownerOf(auth.database, googleSub);
  if (!userId) {
    const came = { email, googleSub };
    if (!vouched(person)) {
      return { is: 'not-vouched', email, google: await sealUnprovedGoogle(auth, came, given.now), next, cookies };
    }
    userId = await joinGoogle(auth, { ...came, now: given.now });
    if (!userId) return { is: 'new', held: await sealHeldAccount(auth, came, given.now), next, cookies };
  }

  const session = await auth.better.api.openSession({ body: { userId }, headers: given.headers, returnHeaders: true });
  if (!session.response.email) return { is: 'failed', signingIn, next, cookies };
  return {
    is: 'signed-in',
    next,
    cookies: [...cookies, ...session.headers.getSetCookie()],
    known: knownBrowser(auth, session.response.email, given.browser),
  };
}

/** Only for the account that they left from, in case someone else has signed in meanwhile. */
async function runErrand(auth: Auth, given: Given, errand: SealedErrand, googleSub: string): Promise<ErrandDone> {
  const done = await onOwnAccount(auth, given.headers, async (transaction, owner): Promise<ErrandDone> => {
    if (owner.id !== errand.personId) return { is: 'not-proved' };
    if (errand.does === 'prove') {
      if ((await ownerOf(transaction, googleSub)) !== owner.id) return { is: 'other-google' };
      const { purpose } = errand;
      return { is: 'proved', purpose, proof: await keepProof(auth, transaction, { ...given, purpose }, owner) };
    }
    const proof = await proofOf(auth, transaction, { ...given, purpose: 'link-google' }, owner);
    if (!proof) return { is: 'not-proved' };
    if (!(await linkGoogle(transaction, { userId: owner.id, googleSub, now: given.now }))) {
      return { is: (await ownerOf(transaction, googleSub)) === owner.id ? 'already-linked' : 'of-another' };
    }
    await forget(transaction, proof);
    return { is: 'linked' };
  });
  return done ?? { is: 'signed-out' };
}

/** Whether a Google account also opens the account of whoever is asking. */
export async function opensWithGoogle(auth: Auth, headers: Headers): Promise<boolean> {
  const asking = await sessionAsking(auth, headers);
  return asking !== null && hasGoogle(auth.database, asking.person.id);
}

const vouched = (person: { email: string; email_verified: boolean; hd?: string | undefined }) =>
  googleVouchesFor({ email: person.email, verified: person.email_verified, workspace: person.hd });

async function readAnswer({ better }: Auth, given: { answer: { state?: string }; headers: Headers }) {
  try {
    const { response, headers } = await better.api.readGoogleAnswer({
      query: given.answer,
      headers: given.headers,
      returnHeaders: true,
    });
    return { ...response, cookies: headers.getSetCookie() };
  } catch (error) {
    // Better Auth leads to a page of its own when this browser did not ask, or asked too long ago.
    if (isAPIError(error) && error.status === 'FOUND') return null;
    throw error;
  }
}

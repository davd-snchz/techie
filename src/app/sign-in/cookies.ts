import { randomBytes } from 'node:crypto';
import { parseSetCookieHeader, toCookieOptions } from 'better-auth/cookies';
import { cookies } from 'next/headers';
import { publicUrl } from '@/public-url';

const minute = 60;
const year = 365 * 24 * 60 * minute;

/** What a browser keeps to sign in, and for how many seconds. */
const lasts = {
  /** The secret that its codes belong to. */
  browser: year,
  /** The proof that it has signed in before. */
  known: year,
  /** What the link of an email left here, to ask for codes whatever others do. */
  pass: year,
  /** Where its last code was sent. */
  email: 30 * minute,
  /** That it was asked for when only those with an account got one. */
  onlyAccounts: 30 * minute,
  /** The proved email of an account that does not exist yet. */
  held: 30 * minute,
  /** The Google account that a code has to prove, because Google does not vouch for its email. */
  google: 30 * minute,
  /** Where they were going when they left for Google, whose answer says it for only 10 minutes. */
  next: 30 * minute,
  /** The secret of what was pressed without an account, until someone signs in: see `asked-upvote.ts`. */
  asked: 30 * minute,
  /** That the person has proved who they are, to change how they get in. */
  proof: 30 * minute,
  /** The address that they want instead of theirs, where the last code to change it was sent. */
  newEmail: 30 * minute,
};
type Kept = keyof typeof lasts;

export async function read(kept: Kept): Promise<string | undefined> {
  return (await cookies()).get(name(kept))?.value;
}

export async function keep(kept: Kept, value: string): Promise<void> {
  (await cookies()).set(name(kept), value, { ...options(), maxAge: lasts[kept] });
}

export async function forget(kept: Kept): Promise<void> {
  (await cookies()).set(name(kept), '', { ...options(), maxAge: 0 });
}

/** Leaves the browser as if it had never signed in. */
export async function forgetAll(): Promise<void> {
  for (const kept of Object.keys(lasts) as Kept[]) await forget(kept);
}

/** The secret of this browser that its codes belong to, or the one of what was pressed. It is made the first time. */
export async function browserSecret(kept: 'browser' | 'asked' = 'browser'): Promise<string> {
  const secret = (await read(kept)) || randomBytes(32).toString('base64url');
  await keep(kept, secret);
  return secret;
}

/** Gives the browser the cookies of its session, as Better Auth wrote them. */
export async function keepSession(setCookies: string[]): Promise<void> {
  const store = await cookies();
  for (const header of setCookies) {
    for (const [cookie, attributes] of parseSetCookieHeader(header)) {
      store.set(cookie, decodeURIComponent(attributes.value), toCookieOptions(attributes));
    }
  }
}

const isSecure = () => publicUrl().startsWith('https:');
/** With `__Host-` no other site under the same domain can write it. It needs `https`. */
const name = (kept: Kept) => `${isSecure() ? '__Host-' : ''}techie.${kept}`;
const options = () => ({ httpOnly: true, sameSite: 'lax', secure: isSecure(), path: '/' }) as const;

import type { GenericEndpointContext } from '@better-auth/core';
import { APIError, createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import * as z from 'zod';

/**
 * Holds a new account back until the person gives a Public Name and says they are 14 or older.
 * Who they proved to be travels in an encrypted cookie, so giving up leaves no row anywhere.
 */
export const pendingCookie = 'techie.pending';
const pendingSeconds = 15 * 60;
const finishPath = '/account/finish';

const pendingShape = z.object({
  email: z.email(),
  googleSub: z.string().optional(),
  expiresAt: z.number(),
});
export type PendingAccount = z.infer<typeof pendingShape>;

export async function readPending(sealed: string | null | undefined, key: Parameters<typeof symmetricDecrypt>[0]['key']) {
  if (!sealed) return null;
  try {
    const pending = pendingShape.parse(JSON.parse(await symmetricDecrypt({ key, data: sealed })));
    return pending.expiresAt > Date.now() ? pending : null;
  } catch {
    return null;
  }
}

/** Better Auth asks this before it creates any user, whatever the way in. */
export const holdNewAccounts: NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']> = async (
  { user, source },
  ctx,
) => {
  if (source.action !== 'create-user' || ctx.path === finishPath) return;
  // An address that Google does not vouch for has to be proved with a code.
  if (source.oauth && !user.emailVerified) return { error: 'email_needs_code' };

  const pending: PendingAccount = {
    email: String(user.email),
    googleSub: source.oauth ? String(source.oauth.profile?.sub) : undefined,
    expiresAt: Date.now() + pendingSeconds * 1000,
  };
  ctx.setCookie(pendingCookie, await symmetricEncrypt({ key: ctx.context.secretConfig, data: JSON.stringify(pending) }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: ctx.context.baseURL.startsWith('https:'),
    path: '/',
    maxAge: pendingSeconds,
  });
  return { error: 'account_needs_details' };
};

export const pendingAccount = () =>
  ({
    id: 'pending-account',
    endpoints: {
      finishAccount: createAuthEndpoint(
        finishPath,
        {
          method: 'POST',
          body: z.object({
            publicName: z.string().trim().min(3).max(30),
            fourteenOrOlder: z.literal(true),
            oauth_query: z.string().optional(),
          }),
        },
        async (ctx) => {
          const pending = await readPending(ctx.getCookie(pendingCookie), ctx.context.secretConfig);
          if (!pending) throw new APIError('BAD_REQUEST', { code: 'NOTHING_PENDING', message: 'Sign in again' });

          const user = await createAccount(ctx, pending, ctx.body.publicName);
          const session = await ctx.context.internalAdapter.createSession(user.id);
          ctx.setCookie(pendingCookie, '', { path: '/', maxAge: 0 });
          // This cookie is also what makes the OAuth provider go on with a connection that was waiting.
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ created: true });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;

async function createAccount(ctx: GenericEndpointContext, pending: PendingAccount, publicName: string) {
  const { internalAdapter } = ctx.context;
  try {
    return await ctx.context.adapter.transaction(async () => {
      const user = await internalAdapter.createUser(
        { email: pending.email, emailVerified: true, name: publicName },
        pending.googleSub ? { method: 'oauth', oauth: { providerId: 'google' } } : { method: 'email-otp' },
      );
      if (pending.googleSub) {
        await internalAdapter.createAccount({ userId: user.id, providerId: 'google', accountId: pending.googleSub });
      }
      return user;
    });
  } catch (error) {
    if (error instanceof APIError) throw error;
    throw new APIError('CONFLICT', { code: 'NAME_OR_EMAIL_TAKEN', message: 'That Public Name or email is already in use' });
  }
}

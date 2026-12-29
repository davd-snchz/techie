import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { getOAuthCallbackPath, parseState } from 'better-auth/oauth2';
import * as z from 'zod';

/** What Google gives to each app that signs people in with it. */
export type GoogleClient = { clientId: string; clientSecret: string };

/** How Better Auth calls Google. */
export const google = 'google';

export const googleProvider = (client: GoogleClient): NonNullable<BetterAuthOptions['socialProviders']>['google'] => ({
  ...client,
  // Only who they are and their email. Without `profile`, Google does not even say their name.
  disableDefaultScope: true,
  scope: ['openid', 'email'],
  includeGrantedScopes: false,
  // Otherwise Google enters at once with the last account, also after signing out on a shared computer.
  prompt: 'select_account',
});

const claims = z.object({ sub: z.string().min(1), email: z.string(), email_verified: z.boolean(), hd: z.string().optional() });

/**
 * Adds what the operations need to sign in with Google. It has no address. Better Auth's own way back from
 * Google is not used: it would keep Google's tokens, and it does not say who the person is when it refuses.
 */
export const googleSignIn = () =>
  ({
    id: 'google-sign-in',
    endpoints: {
      /** Reads the answer of Google, which only works in the browser that asked, and once. */
      readGoogleAnswer: createAuthEndpoint.serverOnly(
        {
          method: 'GET',
          query: z.object({ state: z.string().optional(), code: z.string().optional(), error: z.string().optional() }),
        },
        async (ctx) => {
          const { codeVerifier, callbackURL: next, errand } = await parseState(ctx);
          const provider = ctx.context.socialProviders.find(({ id }) => id === google);
          const { code, error } = ctx.query;
          if (!provider || !code) return ctx.json({ next, errand, person: null, cancelled: error === 'access_denied' });

          // The token comes from Google itself over https, so its signature says nothing new.
          const redirectURI = `${ctx.context.baseURL}${getOAuthCallbackPath(provider)}`;
          try {
            const tokens = await provider.validateAuthorizationCode({ code, codeVerifier, redirectURI });
            const answer = tokens && (await provider.getUserInfo(tokens));
            return ctx.json({ next, errand, person: claims.parse(answer?.data), cancelled: false });
          } catch (error) {
            // The whole error may carry who it was, which never goes to the logs.
            const reason = (error as { error?: unknown } | null)?.error;
            console.error('Google did not say who someone is:', typeof reason === 'string' ? reason : 'unknown');
            return ctx.json({ next, errand, person: null, cancelled: false });
          }
        },
      ),
      /** Opens a session for a person who has just proved who they are. */
      openSession: createAuthEndpoint.serverOnly({ method: 'POST', body: z.object({ userId: z.string() }) }, async (ctx) => {
        const { internalAdapter } = ctx.context;
        const user = await internalAdapter.findUserById(ctx.body.userId);
        if (!user) return ctx.json({ email: null });
        await setSessionCookie(ctx, { session: await internalAdapter.createSession(user.id), user });
        return ctx.json({ email: user.email });
      }),
    },
  }) satisfies BetterAuthPlugin;

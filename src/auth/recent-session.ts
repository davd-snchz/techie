import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint, freshSessionMiddleware } from 'better-auth/api';
import * as z from 'zod';

/**
 * Adds a way to ask whose session this is, that fails unless it began less than `freshAge` ago. Better Auth
 * answers with the clock it wrote the session with. It has no address: only `signedInRecently` reaches it.
 */
export const recentSessions = () =>
  ({
    id: 'recent-sessions',
    endpoints: {
      recentSession: createAuthEndpoint.serverOnly(
        // `disableRefresh`: asking is not a use of the session.
        { method: 'GET', query: z.object({ disableRefresh: z.literal(true) }), use: [freshSessionMiddleware] },
        async (ctx) => ctx.json({ recent: true }),
      ),
    },
  }) satisfies BetterAuthPlugin;

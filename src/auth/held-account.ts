import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import * as z from 'zod';
import { languages } from '@/rules/language';
import type { Auth } from './auth';

/**
 * Who a new person has proved to be, before their account exists. It travels sealed in their browser, so
 * giving up leaves nothing in Techie. A new way in, such as Google, adds here what it has proved.
 */
const heldAccount = z.object({ email: z.string() });
export type HeldAccount = z.infer<typeof heldAccount>;

const sealed = heldAccount.extend({ until: z.number() });
const heldFor = 30 * 60 * 1000;

export async function sealHeldAccount({ better }: Auth, held: HeldAccount, now: Date): Promise<string> {
  const { secretConfig } = await better.$context;
  return symmetricEncrypt({ key: secretConfig, data: JSON.stringify({ ...held, until: now.getTime() + heldFor }) });
}

export async function openHeldAccount({ better }: Auth, data: string, now: Date): Promise<HeldAccount | null> {
  const { secretConfig } = await better.$context;
  try {
    const { until, ...held } = sealed.parse(JSON.parse(await symmetricDecrypt({ key: secretConfig, data })));
    return now.getTime() < until ? held : null;
  } catch {
    return null;
  }
}

export const accountNotFinished = 'account_not_finished';
const finished = 'finished-account';

/** Better Auth asks this before it creates any account, whatever the way in. By default it creates it at once. */
export const refuseAccountsNotFinished: NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']> = ({
  source,
}) => (source.action === 'create-user' && source.method !== finished ? { error: accountNotFinished } : undefined);

/** Adds the only way to create an account. It has no address: only `createAccount` reaches it. */
export const heldAccounts = () =>
  ({
    id: 'held-accounts',
    endpoints: {
      finishAccount: createAuthEndpoint.serverOnly(
        {
          method: 'POST',
          body: heldAccount.extend({ publicName: z.string(), language: z.enum(languages), timeZone: z.string() }),
        },
        async (ctx) => {
          const { publicName, ...person } = ctx.body;
          const user = await ctx.context.internalAdapter.createUser(
            { ...person, name: publicName, emailVerified: true },
            { method: finished },
          );
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ created: true });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;

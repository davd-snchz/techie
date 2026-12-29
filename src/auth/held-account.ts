import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { runWithTransaction } from '@better-auth/core/context';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import * as z from 'zod';
import { languages } from '@/rules/language';
import type { Auth } from './auth';
import { google } from './google';

/**
 * Who a new person has proved to be, before their account exists. It travels sealed in their browser, so
 * giving up leaves nothing in Techie. `googleSub` is their Google account, if they came with it.
 */
const heldAccount = z.object({ email: z.string(), googleSub: z.string().optional() });
export type HeldAccount = z.infer<typeof heldAccount>;

/** A Google account whose address is not proved yet, because Google does not vouch for it. It opens nothing. */
const unprovedGoogle = z.object({ email: z.string(), googleSub: z.string() });
export type UnprovedGoogle = z.infer<typeof unprovedGoogle>;

const heldFor = 30 * 60 * 1000;

export const sealHeldAccount = (auth: Auth, held: HeldAccount, now: Date) => seal(auth, 'proved', held, now);
export const openHeldAccount = (auth: Auth, data: string, now: Date) => open(auth, 'proved', heldAccount, data, now);
export const sealUnprovedGoogle = (auth: Auth, google: UnprovedGoogle, now: Date) => seal(auth, 'unproved', google, now);
export const openUnprovedGoogle = (auth: Auth, data: string, now: Date) => open(auth, 'unproved', unprovedGoogle, data, now);

/** What is sealed says what it `is`, so that nobody can pass something unproved as proved. */
type Kind = 'proved' | 'unproved';

async function seal({ better }: Auth, is: Kind, content: object, now: Date): Promise<string> {
  const { secretConfig } = await better.$context;
  return symmetricEncrypt({ key: secretConfig, data: JSON.stringify({ is, content, until: now.getTime() + heldFor }) });
}

async function open<Content>({ better }: Auth, is: Kind, shape: z.ZodType<Content>, data: string, now: Date): Promise<Content | null> {
  const { secretConfig } = await better.$context;
  const sealed = z.object({ is: z.literal(is), content: shape, until: z.number() });
  try {
    const { content, until } = sealed.parse(JSON.parse(await symmetricDecrypt({ key: secretConfig, data })));
    return now.getTime() < until ? content : null;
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
          const { publicName, googleSub, ...person } = ctx.body;
          const { adapter, internalAdapter } = ctx.context;
          // Both or neither: a Google account that someone else already has leaves no account behind.
          const user = await runWithTransaction(adapter, async () => {
            const created = await internalAdapter.createUser(
              { ...person, name: publicName, emailVerified: true },
              { method: finished },
            );
            if (googleSub) await internalAdapter.createAccount({ userId: created.id, providerId: google, accountId: googleSub });
            return created;
          });
          const session = await internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ created: true });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;

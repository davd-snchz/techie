import { isAPIError } from 'better-auth/api';
import { and, eq } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Auth } from '@/auth/auth';
import {
  account,
  deletedPost,
  notice,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  opportunity,
  post,
  report,
  session,
  upvote,
  user,
} from '@/database/schema';
import { nameOfAi } from '@/rules/access-target';
import { deleteAccounts } from './delete-accounts';
import { onOwnAccount } from './own-account';
import { personAsking, signOut } from './sign-in';

/** Where to find what is of a person, which columns would let someone else in as them, and which only repeat others. */
type Kept = { table: PgTable; person: PgColumn; secrets?: string[]; repeated?: string[] };

/**
 * Everything that Techie keeps of a person, apart from the account itself, by its name in the download. A new
 * table that holds something of a person is added here. Its columns come by themselves.
 */
const everything = {
  waysToSignIn: { table: account, person: account.userId, secrets: ['accessToken', 'refreshToken', 'idToken', 'password'] },
  sessions: { table: session, person: session.userId, secrets: ['token'] },
  connectedAis: { table: oauthConsent, person: oauthConsent.userId },
  renewalsOfConnectedAis: {
    table: oauthRefreshToken,
    person: oauthRefreshToken.userId,
    secrets: ['token', 'rotationReplayResponse'],
  },
  accessOfConnectedAis: { table: oauthAccessToken, person: oauthAccessToken.userId, secrets: ['token'] },
  opportunities: { table: opportunity, person: opportunity.userId },
  posts: { table: post, person: post.userId, repeated: ['searchable'] },
  upvotes: { table: upvote, person: upvote.userId },
  deletedPosts: { table: deletedPost, person: deletedPost.userId },
  // Those that the person made. That someone has reported one of their Posts is not told here, nor anywhere.
  reports: { table: report, person: report.userId },
  notices: { table: notice, person: notice.userId },
} satisfies Record<string, Kept>;

/** All that Techie keeps of whoever is asking, for them to take away. Only their secrets, and what is there twice, are left out. */
export async function personalData(auth: Auth, headers: Headers, now: Date): Promise<Record<string, unknown> | null> {
  const person = await personAsking(auth, headers);
  if (!person) return null;

  // All as it was at one moment, even if something changes meanwhile.
  return auth.database.transaction(
    async (transaction) => {
      const [own] = await transaction.select().from(user).where(eq(user.id, person.id));
      const data: Record<string, Record<string, unknown>[]> = {};
      for (const [name, { table, person: column, secrets = [], repeated = [] }] of Object.entries<Kept>(everything)) {
        const rows = await transaction.select().from(table).where(eq(column, person.id));
        const leftOut = [...secrets, ...repeated];
        data[name] = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !leftOut.includes(key))));
      }
      // Its row only has the letters that Techie knows it by.
      const programs = await transaction
        .select({ clientId: oauthClient.clientId, name: oauthClient.name })
        .from(oauthClient)
        .innerJoin(oauthConsent, and(eq(oauthConsent.clientId, oauthClient.clientId), eq(oauthConsent.userId, person.id)));
      const names = new Map<unknown, string | null>(programs.map(({ clientId, name }) => [clientId, nameOfAi(name)]));
      const connectedAis = data.connectedAis!.map((row) => ({ name: names.get(row.clientId), ...row }));
      return { downloadedAt: now, account: own, ...data, connectedAis };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}

export type DeletedAccount =
  /** The cookies tell the browser to forget its session. */
  | { is: 'deleted'; cookies: string[] }
  | { is: 'signed-out' }
  /** They signed in too long ago, and must do it again. */
  | { is: 'not-recent' }
  /** They signed in to another account after they were asked. */
  | { is: 'another-account' };

/** Whether this session began less than 10 minutes ago. Using it later does not count. */
export async function signedInRecently({ better }: Auth, headers: Headers): Promise<boolean> {
  try {
    return (await better.api.recentSession({ headers, query: { disableRefresh: true } })).recent;
  } catch (error) {
    // Not `instanceof`: see `errorCode` in `sign-in.ts`.
    if (isAPIError(error) && (error.statusCode === 401 || error.statusCode === 403)) return false;
    throw error;
  }
}

/**
 * Deletes the account of whoever is asking and all that is theirs, at once and for good. `confirmed` is the id
 * of the account that they were asked about.
 */
export async function deleteAccount(auth: Auth, headers: Headers, confirmed: string): Promise<DeletedAccount> {
  const person = await personAsking(auth, headers);
  if (!person) return { is: 'signed-out' };
  if (person.id !== confirmed) return { is: 'another-account' };
  if (!(await signedInRecently(auth, headers))) return { is: 'not-recent' };

  const deleted = await onOwnAccount(auth, headers, (transaction, owner) => deleteAccounts(transaction, eq(user.id, owner.id)));
  if (deleted === null) return { is: 'signed-out' };
  return { is: 'deleted', cookies: await signOut(auth, headers) };
}

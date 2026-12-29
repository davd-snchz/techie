import { verifyOAuthQueryParams } from '@better-auth/oauth-provider';
import { getIP, isAPIError } from 'better-auth/api';
import { and, eq, getTableColumns, isNull, lte, notExists, or } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { connectionDays, failedPath, mcpAddress, renewScope } from '@/auth/connected-ais';
import type { Database } from '@/database/client';
import {
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthConsent,
  oauthRefreshToken,
  user,
} from '@/database/schema';
import { accessTarget, nameOfAi, type AccessTarget } from '@/rules/access-target';
import { signInPath } from '@/rules/return-path';
import { visitorIpHeader } from '@/rules/visitor-ip';
import type { Transaction } from './email-quota';
import { personAsking, type Person } from './sign-in';
import { noteUse } from './unused-accounts';

const minute = 60 * 1000;
const day = 24 * 60 * minute;

/** Where an AI sends the person to connect it. */
export const startPath = '/api/auth/oauth2/authorize';

/**
 * Someone arrives from their AI to connect it. It leads to sign-in and back here if they have no session, and then
 * to the question. What cannot be asked goes back to the AI, or to a page that says so if it is not known where.
 */
export async function startConnection({ better, publicUrl }: Auth, request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams;
  // Always asked again: any program can say that it is one already connected.
  asked.set('prompt', 'consent');
  asked.delete('max_age');
  // Older clients do not say these two. Without them their access would open nothing, or end in an hour.
  if (!asked.has('resource')) asked.set('resource', mcpAddress(publicUrl));
  const scopes = asked.get('scope')?.split(' ').filter(Boolean);
  if (scopes && !scopes.includes(renewScope)) asked.set('scope', [...scopes, renewScope].join(' '));

  // Only what it needs, so that it always answers as to a browser that opens a page.
  const headers = only(request.headers, ['cookie', visitorIpHeader]);
  const answer = await better.handler(new Request(`${publicUrl}${startPath}?${asked}`, { headers }));

  const leading = new Headers({ 'cache-control': 'no-store' });
  for (const cookie of answer.headers.getSetCookie()) leading.append('set-cookie', cookie);
  // Without an address, it is an error for programs, and here a person is looking.
  const address = answer.headers.get('location') ?? failedPath;
  const signIn = `${signInPath}?${new URLSearchParams({ next: `${startPath}?${asked}` })}`;
  leading.set('location', address.startsWith(`${signInPath}?`) ? signIn : address);
  return new Response(null, { status: 302, headers: leading });
}

const requestSize = 32 * 1024;

/** What the program of an AI asks by itself, with no person in front: its access, or to leave it. */
export async function answerProgram(auth: Auth, what: 'token' | 'revoke', request: Request): Promise<Response> {
  const body = await readAtMost(request, requestSize);
  return body === null ? tooLong() : pass(auth, what, request.headers, body);
}

/** The program of an AI signs up, because it does not describe itself anywhere. So many can from one IP. */
export async function registerProgram(auth: Auth, request: Request, now: Date): Promise<Response> {
  const wait = auth.aiRegistrations(getIP(request.headers, auth.better.options) ?? 'unknown', now);
  if (wait !== null) {
    const refused = refusal(429, 'temporarily_unavailable', 'Too many programs have signed up from this address.');
    refused.headers.set('retry-after', String(wait));
    return refused;
  }
  const body = await readAtMost(request, requestSize);
  if (body === null) return tooLong();
  const described = readObject(body);
  if (!described) return refusal(400, 'invalid_client_metadata', 'The body must be a JSON object.');

  // Techie would call that address when the person signs out, wherever its name leads, and nobody has to know.
  const kept = { ...described, backchannel_logout_uri: undefined, backchannel_logout_session_required: undefined };
  const headers = new Headers(request.headers);
  headers.set('content-type', 'application/json');
  return pass(auth, 'register', headers, JSON.stringify(kept));
}

function pass({ better, publicUrl }: Auth, what: string, given: Headers, body: string): Promise<Response> {
  // Without the cookies: with a session, whatever signs up would belong to that person.
  const headers = only(given, ['content-type', 'authorization', 'dpop', 'accept', visitorIpHeader]);
  return better.handler(new Request(`${publicUrl}/api/auth/oauth2/${what}`, { method: 'POST', headers, body }));
}

/** What Techie publishes so that an AI finds out how to connect. */
export async function describeServer({ better, publicUrl }: Auth, path: string): Promise<Response> {
  const answer = await better.handler(new Request(`${publicUrl}${path}`));
  if (!answer.ok) return answer;
  // Better Auth also announces what Techie keeps closed.
  const described = Object.entries((await answer.json()) as object).filter(([name]) => !/^(introspection|backchannel)_/.test(name));
  return Response.json(Object.fromEntries(described), { headers: only(answer.headers, ['cache-control']) });
}

export type AskedConnection =
  | { is: 'asked'; person: Person; /** What the AI says it is called. */ name: string | null; sentTo: AccessTarget }
  /** After signing in, `next` asks again. */
  | { is: 'signed-out'; next: string }
  /** It was open for too long, or someone changed it on the way. */
  | { is: 'over' };

/** What to ask the person. `query` is the one of the page where `startConnection` led. */
export async function askedConnection(auth: Auth, headers: Headers, query: URLSearchParams): Promise<AskedConnection> {
  const asked = await readAsked(auth, query);
  if (!asked) return { is: 'over' };
  const person = await personAsking(auth, headers);
  if (!person) return { is: 'signed-out', next: `${startPath}?${asked.original}` };

  const [program] = await auth.database.select().from(oauthClient).where(eq(oauthClient.clientId, asked.clientId));
  return program ? { is: 'asked', person, name: nameOfAi(program.name), sentTo: asked.sentTo } : { is: 'over' };
}

export type AnsweredConnection =
  /** `address` is where the AI waits for the answer. */
  | { is: 'answered'; address: string; cookies: string[] }
  /** They are not asked this any more: the page says what happens now. */
  | { is: 'not-asked' };

/** The person says whether the AI can connect. `confirmed` is the id of the account that they were asked about. */
export async function answerConnection(
  auth: Auth,
  given: { query: URLSearchParams; accept: boolean; confirmed: string; headers: Headers; now: Date },
): Promise<AnsweredConnection> {
  const { headers, accept, now } = given;
  const asked = await readAsked(auth, given.query);
  const person = await personAsking(auth, headers);
  if (!asked || person?.id !== given.confirmed) return { is: 'not-asked' };
  const mine = connection(person.id, asked.clientId);

  if (accept) {
    // Whatever is left of one that is over must not come back with the new one.
    const [before] = await auth.database.select().from(oauthConsent).where(mine);
    if (!before || isOver(before, now)) await disconnect(auth.database, person, asked.clientId);
  }
  try {
    const { response, headers: answered } = await auth.better.api.oauth2Consent({
      body: { accept, oauth_query: asked.signed },
      headers,
      returnHeaders: true,
    });
    if (accept) await auth.database.update(oauthConsent).set({ lastUsedAt: now }).where(mine);
    return { is: 'answered', address: response.url, cookies: answered.getSetCookie() };
  } catch (error) {
    if (isAPIError(error)) return { is: 'not-asked' };
    throw error;
  }
}

/**
 * Whose Opportunities an access opens, if it still opens any, and counts it as a use. An access is signed and kept
 * nowhere, so this is what ends it at once when the person disconnects the AI or deletes the account.
 */
export async function connectionOf(
  { database }: Pick<Auth, 'database'>,
  access: { userId: string; clientId: string; givenAt: Date },
  now: Date,
): Promise<Person | null> {
  const { id, publicName, email, language, timeZone, dayOrNight, declinedTimeZones } = getTableColumns(user);
  const mine = connection(access.userId, access.clientId);
  const [found] = await database
    .select({
      person: { id, publicName, email, language, timeZone, dayOrNight, declinedTimeZones },
      createdAt: oauthConsent.createdAt,
      lastUsedAt: oauthConsent.lastUsedAt,
    })
    .from(oauthConsent)
    .innerJoin(user, eq(user.id, oauthConsent.userId))
    .where(mine);
  // One from before belongs to a connection that was cut. An access only says the second when it was given.
  if (!found || access.givenAt.getTime() < found.createdAt.getTime() - (found.createdAt.getTime() % 1000)) return null;
  if (isOver(found, now)) {
    // So that the AI cannot renew its access either, and asks the person.
    await disconnect(database, found.person, access.clientId);
    return null;
  }
  if (now.getTime() - found.lastUsedAt!.getTime() >= minute) {
    await database.update(oauthConsent).set({ lastUsedAt: now }).where(mine);
  }
  // Whoever only talks to their AI also uses Techie.
  await noteUse(database, found.person.id, now);
  return found.person;
}

/** Cuts the access of an AI at once, on every device where the person uses it. */
export async function disconnect(database: Database, { id }: Pick<Person, 'id'>, clientId: string): Promise<void> {
  await database.transaction((transaction) => forget(transaction, id, clientId));
}

/**
 * Deletes what no longer serves anyone: connections that have ended, programs that nobody has connected in a month
 * and access that has expired. It can be repeated at any time.
 */
export async function forgetUnusedConnections(database: Database, now: Date): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * day);
  await database.transaction(async (transaction) => {
    const over = await transaction
      .select({ userId: oauthConsent.userId, clientId: oauthConsent.clientId })
      .from(oauthConsent)
      .where(
        or(
          lte(oauthConsent.lastUsedAt, ago(connectionDays)),
          and(isNull(oauthConsent.lastUsedAt), lte(oauthConsent.createdAt, ago(1))),
        ),
      )
      .for('update');
    for (const { userId, clientId } of over) await forget(transaction, userId, clientId);

    await transaction.delete(oauthAccessToken).where(lte(oauthAccessToken.expiresAt, now));
    await transaction.delete(oauthClientAssertion).where(lte(oauthClientAssertion.expiresAt, now));
    // One that was renewed stays for a week: if it comes back, someone has copied it.
    await transaction
      .delete(oauthRefreshToken)
      .where(or(lte(oauthRefreshToken.expiresAt, now), lte(oauthRefreshToken.revoked, ago(7))));

    const connected = transaction.select().from(oauthConsent).where(eq(oauthConsent.clientId, oauthClient.clientId));
    await transaction.delete(oauthClient).where(and(lte(oauthClient.updatedAt, ago(30)), notExists(connected)));
  });
}

async function forget(transaction: Transaction, userId: string, clientId: string): Promise<void> {
  for (const table of [oauthAccessToken, oauthRefreshToken, oauthConsent]) {
    await transaction.delete(table).where(and(eq(table.userId, userId), eq(table.clientId, clientId)));
  }
}

const connection = (userId: string, clientId: string) =>
  and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId));

/** Without a last use, it was never finished. */
const isOver = ({ lastUsedAt }: { lastUsedAt: Date | null }, now: Date) =>
  !lastUsedAt || now.getTime() - lastUsedAt.getTime() >= connectionDays * day;

/** What the AI asked, if it is as Techie signed it and has not expired. */
async function readAsked({ better }: Auth, query: URLSearchParams) {
  // The page may have parameters of its own, and the signature says which ones it covers.
  const names = new Set(['sig', 'ba_param', ...query.getAll('ba_param')]);
  const signed = new URLSearchParams([...query].filter(([name]) => names.has(name)));
  const { secret } = await better.$context;
  if (!signed.has('sig') || !(await verifyOAuthQueryParams(signed.toString(), secret))) return null;

  const clientId = signed.get('client_id');
  const sentTo = accessTarget(signed.get('redirect_uri') ?? '');
  if (!clientId || !sentTo) return null;
  const original = new URLSearchParams([...signed].filter(([name]) => !/^(sig|exp|ba_.*)$/.test(name)));
  return { clientId, sentTo, signed: signed.toString(), original };
}

function only(headers: Headers, names: string[]): Headers {
  return new Headers(names.flatMap((name) => (headers.has(name) ? [[name, headers.get(name)!] as [string, string]] : [])));
}

const refusal = (status: number, error: string, description: string) =>
  Response.json({ error, error_description: description }, { status, headers: { 'cache-control': 'no-store' } });

const tooLong = () => refusal(413, 'invalid_request', 'The request is too long.');

function readObject(text: string): Record<string, unknown> | null {
  try {
    const read: unknown = JSON.parse(text);
    return read && typeof read === 'object' && !Array.isArray(read) ? (read as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The body of a request, or nothing if it is longer. Whoever sends it may not say how long it is. */
async function readAtMost(request: Request, bytes: number): Promise<string | null> {
  const parts: Uint8Array[] = [];
  let length = 0;
  for await (const part of request.body ?? []) {
    length += part.length;
    if (length > bytes) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

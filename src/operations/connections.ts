import { verifyOAuthQueryParams } from '@better-auth/oauth-provider';
import { getIP, isAPIError } from 'better-auth/api';
import { and, eq, getTableColumns } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { failedPath, mcpAddress, renewScope } from '@/auth/connected-ais';
import { oauthClient, oauthConsent, user } from '@/database/schema';
import { accessTarget, nameOfAi, type AccessTarget } from '@/rules/access-target';
import { isOver } from '@/rules/connection';
import { signInPath } from '@/rules/return-path';
import { visitorIpHeader } from '@/rules/visitor-ip';
import { reportServerError } from '@/server-error';
import { disconnect } from './disconnect';
import { signedInRecently } from './personal-data';
import { alreadyUsed, personAsking, type Person } from './sign-in';
import { noteUse } from './unused-accounts';

const minute = 60 * 1000;

/** Where an AI sends the person to connect it. */
export const startPath = '/api/auth/oauth2/authorize';

/**
 * Someone arrives from their AI to connect it. It leads to sign-in and back here if they have no session, and then
 * to the question. What cannot be asked goes back to the AI, or to a page that says so if it is not known where.
 */
export async function startConnection(auth: Auth, request: Request): Promise<Response> {
  const { publicUrl } = auth;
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
  const answer = await answerOf(auth, new Request(`${publicUrl}${startPath}?${asked}`, { headers }));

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

function pass(auth: Auth, what: string, given: Headers, body: string): Promise<Response> {
  // Without the cookies: with a session, whatever signs up would belong to that person.
  const headers = only(given, ['content-type', 'authorization', 'dpop', 'accept', visitorIpHeader]);
  return answerOf(auth, new Request(`${auth.publicUrl}/api/auth/oauth2/${what}`, { method: 'POST', headers, body }));
}

/** What Techie publishes so that an AI finds out how to connect. */
export async function describeServer(auth: Auth, path: string): Promise<Response> {
  const answer = await answerOf(auth, new Request(`${auth.publicUrl}${path}`));
  if (!answer.ok) return answer;
  // Better Auth also announces what Techie keeps closed.
  const described = Object.entries((await answer.json()) as object).filter(([name]) => !/^(introspection|backchannel)_/.test(name));
  return Response.json(Object.fromEntries(described), { headers: only(answer.headers, ['cache-control']) });
}

/** Better Auth answers, also when it fails, so Next.js never sees it and the alerts are told here. */
async function answerOf({ better }: Auth, request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  try {
    const answer = await better.handler(request);
    if (answer.status >= 500) reportServerError(`Better Auth answered ${answer.status} at ${pathname}`);
    return answer;
  } catch (error) {
    reportServerError(`Better Auth failed at ${pathname}`, error);
    return refusal(500, 'server_error', 'Something failed inside Techie. Try again later.');
  }
}

export type AskedConnection =
  | {
      is: 'asked';
      person: Person;
      /** What the AI says it is called. */
      name: string | null;
      sentTo: AccessTarget;
      /** Whether they can accept. If not, they sign in again first, and `next` asks again. */
      recent: boolean;
      next: string;
    }
  /** After signing in, `next` asks again. */
  | { is: 'signed-out'; next: string }
  /** It was open for too long, or someone changed it on the way. */
  | { is: 'over' };

/** What to ask the person. `query` is the one of the page where `startConnection` led. */
export async function askedConnection(auth: Auth, headers: Headers, query: URLSearchParams): Promise<AskedConnection> {
  const asked = await readAsked(auth, query);
  if (!asked) return { is: 'over' };
  const next = `${startPath}?${asked.original}`;
  const person = await personAsking(auth, headers);
  if (!person) return { is: 'signed-out', next };

  const [program] = await auth.database.select().from(oauthClient).where(eq(oauthClient.clientId, asked.clientId));
  if (!program) return { is: 'over' };
  const recent = await signedInRecently(auth, headers);
  return { is: 'asked', person, name: nameOfAi(program.name), sentTo: asked.sentTo, recent, next };
}

export type AnsweredConnection =
  /** `address` is where the AI waits for the answer. */
  | { is: 'answered'; address: string; cookies: string[] }
  /** They signed in too long ago to accept, and must do it again. */
  | { is: 'not-recent' }
  /** They are not asked this any more: the page says what happens now. */
  | { is: 'not-asked' };

/**
 * The person says whether the AI can connect. `confirmed` is the id of the account that they were asked about.
 * A yes needs a recent sign-in: the connection of whoever stole a session would outlive a change of email.
 */
export async function answerConnection(
  auth: Auth,
  given: { query: URLSearchParams; accept: boolean; confirmed: string; headers: Headers; now: Date },
): Promise<AnsweredConnection> {
  const { headers, accept, now } = given;
  const asked = await readAsked(auth, given.query);
  const person = await personAsking(auth, headers);
  if (!asked || person?.id !== given.confirmed) return { is: 'not-asked' };
  if (accept && !(await signedInRecently(auth, headers))) return { is: 'not-recent' };
  if (!accept) return tellBetter(auth, asked.signed, given);

  const mine = connection(person.id, asked.clientId);
  // Pressed twice at once, one connects and the other asks again.
  const name = `${person.id} ${asked.clientId}`;
  if (connecting.has(name)) return { is: 'not-asked' };
  connecting.add(name);
  try {
    // Whatever is left of one that is over must not come back with the new one.
    const [before] = await auth.database.select().from(oauthConsent).where(mine);
    if (!before || isOver(before, now)) await disconnect(auth.database, person, asked.clientId);
    const answered = await tellBetter(auth, asked.signed, given);
    if (answered.is === 'answered') await auth.database.update(oauthConsent).set({ lastUsedAt: now }).where(mine);
    return answered;
  } finally {
    connecting.delete(name);
  }
}

/**
 * Who is connecting which program at this moment. It is kept in memory, because there is one Techie. A lock in the
 * database would hold a connection while Better Auth asks for others, and a few at once would leave none for anyone.
 */
const connecting = new Set<string>();

async function tellBetter(
  { better }: Auth,
  query: string,
  { accept, headers }: { accept: boolean; headers: Headers },
): Promise<AnsweredConnection> {
  try {
    const { response, headers: answered } = await better.api.oauth2Consent({ body: { accept, oauth_query: query }, headers, returnHeaders: true });
    return { is: 'answered', address: response.url, cookies: answered.getSetCookie() };
  } catch (error) {
    // The database has the last word on two at once, if for a moment there are two Techies.
    if (isAPIError(error) || alreadyUsed(error) === 'oauth_consent_unique') return { is: 'not-asked' };
    throw error;
  }
}

export type Connection = { person: Person; /** What the AI says it is called. */ ai: { name: string | null } };

/**
 * Whose Opportunities an access opens and to which AI, if it still opens any, and counts it as a use. An access is signed and kept
 * nowhere, so this is what ends it at once when the person disconnects the AI or deletes the account.
 */
export async function connectionOf(
  { database }: Pick<Auth, 'database'>,
  access: { userId: string; clientId: string; givenAt: Date },
  now: Date,
): Promise<Connection | null> {
  const { id, publicName, email, language, timeZone, dayOrNight, declinedTimeZones } = getTableColumns(user);
  const mine = connection(access.userId, access.clientId);
  const [found] = await database
    .select({
      person: { id, publicName, email, language, timeZone, dayOrNight, declinedTimeZones },
      name: oauthClient.name,
      createdAt: oauthConsent.createdAt,
      lastUsedAt: oauthConsent.lastUsedAt,
    })
    .from(oauthConsent)
    .innerJoin(user, eq(user.id, oauthConsent.userId))
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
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
  return { person: found.person, ai: { name: nameOfAi(found.name) } };
}

const connection = (userId: string, clientId: string) =>
  and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId));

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

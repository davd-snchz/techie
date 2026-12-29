import { createHash } from 'node:crypto';

// A pretend Google for the tests. It does what its documentation says, and nothing leaves the computer:
// https://developers.google.com/identity/openid-connect/openid-connect

/** What Google knows of one of its accounts, with the names it uses. */
export type GoogleAccount = {
  sub: string;
  email: string;
  email_verified: boolean;
  /** The domain of the organization, only in Google Workspace. */
  hd?: string;
  name: string;
  picture: string;
};

export const googleClient = { clientId: 'techie.apps.googleusercontent.example', clientSecret: 'only-for-the-tests' };

type Grant = { account: GoogleAccount; scopes: string[]; challenge: string; clientId: string; redirectUri: string };
const usedCodes = new Set<string>();

/** Someone accepts at Google, at the address where Techie sent them. Gives the address where Google sends them back. */
export function acceptAtGoogle(asked: string, account: GoogleAccount): string {
  const { challenge, clientId, redirectUri, scopes } = request(asked);
  // The code carries its own grant, because the tests and the server may be different processes.
  const grant: Grant = { account, scopes, challenge, clientId, redirectUri };
  const unique = { ...grant, unique: crypto.randomUUID() };
  return back(asked, { code: Buffer.from(JSON.stringify(unique)).toString('base64url') });
}

/** Someone changes their mind at Google. */
export const refuseAtGoogle = (asked: string) => back(asked, { error: 'access_denied' });

/** `fetch`, except that what Techie asks Google is answered here. */
export function fetchWithPretendGoogle(real: typeof fetch): typeof fetch {
  return async (input, init) => {
    const { url } = new Request(input, init);
    if (new URL(url).hostname !== 'oauth2.googleapis.com') return real(input, init);
    return tokens(url, new URLSearchParams(await new Request(input, init).text()));
  };
}

function request(asked: string) {
  const url = new URL(asked);
  const given = (name: string) => {
    const value = url.searchParams.get(name);
    if (!value) throw new Error(`Google needs ${name}`);
    return value;
  };
  if (url.origin + url.pathname !== 'https://accounts.google.com/o/oauth2/v2/auth') throw new Error(`Not Google: ${asked}`);
  if (given('response_type') !== 'code') throw new Error('Techie asks for a code');
  if (given('code_challenge_method') !== 'S256') throw new Error('The challenge has to be hashed');
  const scopes = given('scope').split(' ');
  if (!scopes.includes('openid')) throw new Error('Without openid there is no id token');
  return { challenge: given('code_challenge'), clientId: given('client_id'), redirectUri: given('redirect_uri'), state: given('state'), scopes };
}

function back(asked: string, answer: Record<string, string>): string {
  const { redirectUri, state } = request(asked);
  return `${redirectUri}?${new URLSearchParams({ state, ...answer })}`;
}

function tokens(url: string, form: URLSearchParams): Response {
  const refuse = (error: string, status = 400) => Response.json({ error }, { status });
  if (new URL(url).pathname !== '/token' || form.get('grant_type') !== 'authorization_code') return refuse('invalid_request');
  if (form.get('client_id') !== googleClient.clientId || form.get('client_secret') !== googleClient.clientSecret) {
    return refuse('invalid_client', 401);
  }

  const code = form.get('code') ?? '';
  let grant: Grant;
  try {
    grant = JSON.parse(Buffer.from(code, 'base64url').toString()) as Grant;
  } catch {
    return refuse('invalid_grant');
  }
  const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
  const matches = grant.challenge === challenge && grant.redirectUri === form.get('redirect_uri') && grant.clientId === googleClient.clientId;
  if (usedCodes.has(code) || !matches) return refuse('invalid_grant');
  usedCodes.add(code);

  return Response.json({
    access_token: 'pretend-access',
    expires_in: 3599,
    scope: grant.scopes.join(' '),
    token_type: 'Bearer',
    id_token: idToken(grant),
  });
}

/** Google only says what was asked for. The signature is not real: Techie takes the token from Google itself. */
function idToken({ account, scopes, clientId }: Grant): string {
  const { sub, email, email_verified, hd, name, picture } = account;
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://accounts.google.com',
    aud: clientId,
    azp: clientId,
    iat: now,
    exp: now + 3600,
    sub,
    ...(hd && { hd }),
    ...(scopes.includes('email') && { email, email_verified }),
    ...(scopes.includes('profile') && { name, picture }),
  };
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'RS256', kid: 'pretend', typ: 'JWT' })}.${part(claims)}.not-a-signature`;
}

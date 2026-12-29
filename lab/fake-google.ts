// NOT Google. It signs id tokens the way Google does, for whoever the caller asks with `login_hint`.
import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

const { publicKey, privateKey } = await generateKeyPair('RS256');
const key = { ...(await exportJWK(publicKey)), kid: 'fake', alg: 'RS256', use: 'sig' };
type Grant = { person: Record<string, unknown>; challenge: string | null; clientId: string; redirectUri: string };
const grants = new Map<string, Grant>();

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://fake');
  const json = (status: number, body: unknown) =>
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

  if (url.pathname === '/certs') return json(200, { keys: [key] });
  if (url.pathname === '/authorize') {
    // `person` is added by the check to the address the app sends the browser to.
    const code = randomUUID();
    const redirectUri = url.searchParams.get('redirect_uri') ?? '';
    grants.set(code, {
      person: JSON.parse(url.searchParams.get('person') ?? '{}'),
      challenge: url.searchParams.get('code_challenge'),
      clientId: url.searchParams.get('client_id') ?? '',
      redirectUri,
    });
    const back = new URL(redirectUri);
    back.searchParams.set('code', code);
    back.searchParams.set('state', url.searchParams.get('state') ?? '');
    return response.writeHead(302, { location: back.href }).end();
  }
  if (url.pathname === '/token') {
    let text = '';
    for await (const part of request) text += part;
    const form = new URLSearchParams(text);
    const grant = grants.get(form.get('code') ?? '');
    grants.delete(form.get('code') ?? '');
    const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
    if (!grant || grant.challenge !== proof || grant.redirectUri !== form.get('redirect_uri')) {
      return json(400, { error: 'invalid_grant' });
    }
    const idToken = await new SignJWT(grant.person)
      .setProtectedHeader({ alg: 'RS256', kid: 'fake' })
      .setIssuer('https://accounts.google.com')
      .setAudience(grant.clientId)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);
    return json(200, { access_token: 'fake-access', expires_in: 3600, id_token: idToken, token_type: 'Bearer' });
  }
  json(404, {});
}).listen(4000);

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { Ai, claudeCode } from './ai.ts';
import { newEmail, newName, openLab, Visitor } from './visitor.ts';

const lab = openLab();
after(() => lab.database.end());
const rows = async (text: string, ...values: unknown[]) => (await lab.database.query(text, values)).rows;
const modern = { protocol: '2026-07-28', metadata: claudeCode } as const;

/** What the browser client sends back: only the parameters that Techie signed. */
function signed(url: URL) {
  const names = new Set(['sig', 'ba_param', ...url.searchParams.getAll('ba_param')]);
  return new URLSearchParams([...url.searchParams].filter(([name]) => names.has(name))).toString();
}
async function answer(visitor: Visitor, consent: URL, accept = true) {
  assert.equal(consent.pathname, '/lab/consent', consent.href);
  const { status, body } = await visitor.post('/oauth2/consent', { accept, oauth_query: signed(consent) });
  assert.equal(status, 200, JSON.stringify(body));
  return new URL(String(body.url));
}
/** Someone signed in connects an AI from the first refused call to the last step. */
async function connect(visitor: Visitor, ai: Ai) {
  const { url, response } = await visitor.open(await ai.ask());
  const page = await response?.text();
  await ai.receive(await answer(visitor, url));
  return page ?? '';
}
const userId = async (person: { email: string }) => (await rows(`select id from "user" where email = $1`, person.email))[0].id;
const plusDays = (days: number, table: string, where: string, ...values: unknown[]) =>
  rows(`update ${table} set expires_at = expires_at - interval '${days} days' where ${where}`, ...values);

describe('MCP', { concurrency: true }, () => {
  test('Client ID Metadata Document, the real one of Claude Code, over 2026-07-28', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    const page = await connect(person, ai);
    assert.match(page, /Claude Code/);
    assert.match(page, /described at .*claude\.ai/);
    assert.match(page, /program on your own computer/);
    assert.equal(ai.client?.client_id, claudeCode);
    const { tools, said } = await ai.call();
    assert.deepEqual(tools, ['who_am_i']);
    assert.deepEqual(said, { publicName: (await person.session())!.user.name, client: claudeCode, era: 'modern', greeting: 'hola' });
    const [client] = await rows(`select client_discovery_id from oauth_client where client_id = $1`, claudeCode);
    assert.equal(client.client_discovery_id, 'cimd');
  });

  test('Dynamic Client Registration, over 2026-07-28', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, { protocol: '2026-07-28' });
    await connect(person, ai);
    assert.doesNotMatch(ai.client!.client_id, /^https/);
    assert.equal((await ai.call()).said.era, 'modern');
  });

  test('the older protocol, with the v1 SDK and Dynamic Client Registration', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, { protocol: 'v1 SDK' });
    await connect(person, ai);
    const { said } = await ai.call();
    assert.equal(said.era, 'legacy');
    // It asks only for the scopes of the 401, so it never gets the token that makes a connection last.
    assert.equal(ai.tokens!.scope, 'techie');
    assert.equal(ai.tokens!.refresh_token, undefined);
    assert.equal(said.publicName, (await person.session())!.user.name);
    for (const version of ['2025-11-25', '2025-06-18', '2025-03-26']) {
      const params = { protocolVersion: version, capabilities: {}, clientInfo: { name: 'raw', version: '1' } };
      const response = await ai.raw(ai.tokens!.access_token, {}, { jsonrpc: '2.0', id: 1, method: 'initialize', params });
      const text = (await response.text()).replace(/^[\s\S]*?data: /, '');
      assert.equal(JSON.parse(text).result.protocolVersion, version);
    }
  });

  test('announces neither email nor any other personal scope, and refuses to give it', async () => {
    const visitor = await Visitor.withAccount(lab);
    const server = (await (await fetch(`${lab.url}/.well-known/oauth-authorization-server/api/auth`)).json()) as Record<string, string[]>;
    const resource = (await (await fetch(`${lab.url}/.well-known/oauth-protected-resource/mcp`)).json()) as Record<string, string[]>;
    assert.deepEqual(server.scopes_supported, ['techie', 'offline_access']);
    assert.deepEqual(resource.scopes_supported, ['techie']);
    assert.ok(server.token_endpoint_auth_methods_supported?.includes('none'));
    assert.equal(String(server.client_id_metadata_document_supported), 'true');

    const ai = new Ai(visitor, modern);
    const url = await ai.ask();
    assert.doesNotMatch(url.searchParams.get('scope') ?? '', /email|openid|profile/);
    url.searchParams.set('scope', 'techie email');
    const { url: end } = await visitor.open(url);
    assert.equal(end.searchParams.get('error'), 'invalid_scope');
  });

  test('a new person makes the account while connecting', async () => {
    const visitor = new Visitor(lab);
    const ai = new Ai(visitor, modern);
    const { url } = await visitor.open(await ai.ask());
    assert.equal(url.pathname, '/lab/sign-in');
    const email = newEmail();
    const held = await visitor.enterCode(email, await visitor.askForCode(email), signed(url));
    assert.equal(held.body.code, 'account_needs_details');
    assert.deepEqual(await rows(`select 1 from "user" where email = $1`, email), []);
    const name = newName();
    const finished = await visitor.finish(name, signed(url));
    assert.equal(finished.status, 200, JSON.stringify(finished.body));
    await ai.receive(await answer(visitor, new URL(String(finished.body.url), lab.url)));
    assert.equal((await ai.call()).said.publicName, name);
  });

  test('a new person makes the account with the pretend Google while connecting', async () => {
    const visitor = new Visitor(lab);
    const ai = new Ai(visitor, modern);
    const { url } = await visitor.open(await ai.ask());
    const { body } = await visitor.post('/sign-in/social', {
      provider: 'google',
      callbackURL: '/lab/me',
      errorCallbackURL: `/lab/welcome${url.search}`,
      oauth_query: signed(url),
    });
    const google = new URL(String(body.url));
    const email = newEmail().replace('example.test', 'gmail.com');
    google.searchParams.set('person', JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name: 'G' }));
    const back = (await fetch(google, { redirect: 'manual' })).headers.get('location')!;
    const { url: welcome } = await visitor.open(back);
    assert.equal(welcome.pathname, '/lab/welcome');
    const name = newName();
    const finished = await visitor.finish(name, signed(welcome));
    assert.equal(finished.status, 200, JSON.stringify(finished.body));
    await ai.receive(await answer(visitor, new URL(String(finished.body.url), lab.url)));
    assert.equal((await ai.call()).said.publicName, name);

    // And with the account made, Google alone goes on to the consent of another AI.
    const elsewhere = new Visitor(lab);
    const other = new Ai(elsewhere, { protocol: '2026-07-28' });
    const { url: signIn } = await elsewhere.open(await other.ask());
    const again = await elsewhere.post('/sign-in/social', { provider: 'google', callbackURL: '/lab/me', oauth_query: signed(signIn) });
    const page = new URL(String(again.body.url));
    page.searchParams.set('person', JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name: 'G' }));
    const { url: consent } = await elsewhere.open((await fetch(page, { redirect: 'manual' })).headers.get('location')!);
    assert.equal(consent.pathname, '/lab/consent');
  });

  test('refusing tells the AI and connects nothing', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    const { url } = await person.open(await ai.ask());
    const back = await answer(person, url, false);
    assert.equal(back.searchParams.get('error'), 'access_denied');
    assert.deepEqual(await rows(`select 1 from oauth_consent where user_id = $1`, await userId(person)), []);
  });

  test('disconnecting works at once, and connecting again does not revive the old token', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    await connect(person, ai);
    const old = { ...ai.tokens! };
    assert.equal((await ai.raw(old.access_token)).status, 200);
    const cut = await person.fetch('/lab/disconnect', {
      method: 'POST',
      headers: { origin: lab.url },
      body: JSON.stringify({ clientId: claudeCode }),
    });
    assert.equal(cut.status, 204);
    const refused = await ai.raw(old.access_token);
    assert.equal(refused.status, 401);
    assert.match(refused.headers.get('www-authenticate') ?? '', /resource_metadata=/);
    assert.deepEqual(await ai.refresh(old.refresh_token), { status: 400, error: 'invalid_grant' });

    await new Promise((resolve) => setTimeout(resolve, 1100));
    const again = new Ai(person, modern);
    await connect(person, again);
    assert.equal((await again.raw(again.tokens!.access_token)).status, 200);
    assert.equal((await again.raw(old.access_token)).status, 401);
  });

  test('a connection lasts 90 days from last use, and signing out does not end it', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    await connect(person, ai);
    const id = await userId(person);
    const left = async () =>
      (await rows(`select extract(epoch from max(expires_at) - now() at time zone 'utc')::float / 86400 as days from oauth_refresh_token where user_id = $1 and revoked is null`, id))[0].days;
    assert.ok(Math.abs((await left()) - 90) < 0.01, `${await left()} days`);

    assert.equal((await person.post('/sign-out', {})).status, 200);
    assert.equal(await person.session(), null);
    assert.equal((await ai.raw(ai.tokens!.access_token)).status, 200);

    await plusDays(89, 'oauth_refresh_token', 'user_id = $1', id);
    assert.equal((await ai.refresh()).status, 200);
    assert.ok(Math.abs((await left()) - 90) < 0.01, 'using it on day 89 gives 90 more');
    assert.equal((await ai.call()).said.client, claudeCode);

    await plusDays(91, 'oauth_refresh_token', 'user_id = $1', id);
    assert.deepEqual(await ai.refresh(), { status: 400, error: 'invalid_grant' });
  });

  test('deleting the account ends its connections', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    await connect(person, ai);
    const id = await userId(person);
    await rows(`delete from "user" where id = $1`, id);
    assert.equal((await ai.raw(ai.tokens!.access_token)).status, 401);
    assert.deepEqual(await ai.refresh(), { status: 400, error: 'invalid_grant' });
    for (const table of ['session', 'account', 'oauth_consent', 'oauth_refresh_token']) {
      assert.deepEqual(await rows(`select 1 from ${table} where user_id = $1`, id), [], table);
    }
  });

  test('the document of Claude on the web is accepted up to the consent screen', async () => {
    const person = await Visitor.withAccount(lab);
    const url = await new Ai(person, modern).ask();
    url.searchParams.set('client_id', 'https://claude.ai/oauth/mcp-oauth-client-metadata');
    url.searchParams.set('redirect_uri', 'https://claude.ai/api/mcp/auth_callback');
    const { url: end, response } = await person.open(url);
    assert.equal(end.pathname, '/lab/consent', end.href);
    // Nobody accepts here: that would send a code to Claude.
    assert.match((await response!.text()).replaceAll('<!-- -->', ''), /Access is sent to <strong>claude\.ai/);
  });

  test('refuses other origins, other redirects, and documents on private addresses', async () => {
    const person = await Visitor.withAccount(lab);
    const ai = new Ai(person, modern);
    assert.equal((await ai.raw(undefined, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await ai.raw('not-a-token')).status, 401);
    const asked = await ai.ask();
    const elsewhere = new URL(asked);
    elsewhere.searchParams.set('redirect_uri', 'https://evil.example/callback');
    const bad = await person.open(elsewhere);
    assert.notEqual(bad.url.pathname, '/lab/consent');
    assert.notEqual(bad.url.host, 'evil.example');
    // A public name that points to 127.0.0.1.
    for (const id of ['https://127.0.0.1/client.json', 'https://localtest.me/client.json']) {
      const inside = new URL(asked);
      inside.searchParams.set('client_id', id);
      const { url } = await person.open(inside);
      assert.notEqual(url.pathname, '/lab/consent', id);
      assert.deepEqual(await rows(`select 1 from oauth_client where client_id = $1`, id), []);
    }
  });

  test('registrations are limited per visitor', async () => {
    const visitor = new Visitor(lab);
    const register = () =>
      visitor.post('/oauth2/register', { client_name: 'Many', redirect_uris: ['http://localhost/callback'], token_endpoint_auth_method: 'none' });
    const statuses = [];
    for (let times = 0; times < 6; times++) statuses.push((await register()).status);
    assert.deepEqual(statuses.map((status) => status < 300), [true, true, true, true, true, false]);
    assert.equal(statuses[5], 429);
  });
});

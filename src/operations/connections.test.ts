import { createServer } from 'node:net';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import type { AiSettings } from '@/auth/ai-settings';
import { account, oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken, session, user } from '@/database/schema';
import { visitorIpHeader } from '@/rules/visitor-ip';
import { Ai, answers, claude, connect, follow, open, question, readClaude } from '../../tests/operations/ai';
import { fetchWithPretendGoogle, refuseAtGoogle } from '../../tests/google';
import { watchFailures } from '../../tests/operations/signs';
import { authOver, createTestAuth, Visitor } from '../../tests/operations/visitor';
import { answerConnection, askedConnection } from './connections';
import { disconnect, forgetUnusedConnections } from './disconnect';
import { deleteAccount } from './personal-data';

const techie = 'https://techie.example';
const now = new Date('2027-03-06T20:00:00Z');
const minute = 60_000;
const day = 24 * 60 * minute;

// Better Auth and the tokens use the clock of the computer.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now }));
afterEach(() => void vi.useRealTimers());

const clock = () => vi.getMockedSystemTime()!;

const start = (ais: Partial<AiSettings> = {}) => createTestAuth(undefined, { readProgram: readClaude, ais });

async function ada(auth: Visitor['auth']) {
  const visitor = new Visitor(auth);
  await visitor.signIn('ada@example.com', 'Ada');
  return visitor;
}

const enters = async (ai: Ai) => (await ai.call()).status === 200;

describe('what Techie publishes', () => {
  test('leads from a refused call to where to connect', async () => {
    const auth = await start();
    const refused = await new Ai(auth).call();
    expect(refused.status).toBe(401);
    expect(refused.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://techie.example/.well-known/oauth-protected-resource/mcp"',
    );

    const resource = await (await open(auth, new Request(`${techie}/.well-known/oauth-protected-resource/mcp`))).json();
    expect(resource).toMatchObject({ resource: `${techie}/mcp`, authorization_servers: [`${techie}/api/auth`] });
  });

  test('offers the two ways to register, and only the scopes that Techie needs', async () => {
    const auth = await start();
    const read = async (path: string) => (await (await open(auth, new Request(techie + path))).json()) as Record<string, unknown>;

    const server = await read('/.well-known/oauth-authorization-server/api/auth');
    expect(server).toMatchObject({
      scopes_supported: ['opportunities', 'offline_access'],
      client_id_metadata_document_supported: true,
      registration_endpoint: `${techie}/api/auth/oauth2/register`,
    });
    // Nothing about addresses that are closed.
    const addresses = Object.entries(server).filter(([name]) => /_(endpoint|uri)$/.test(name));
    expect(addresses.map(([name]) => name).sort()).toEqual([
      'authorization_endpoint',
      'jwks_uri',
      'registration_endpoint',
      'revocation_endpoint',
      'token_endpoint',
    ]);
    expect(Object.keys(server).filter((name) => /introspection|logout/.test(name))).toEqual([]);
    expect((await read('/.well-known/oauth-protected-resource/mcp')).scopes_supported).toEqual(['opportunities']);
  });

  test('gives no other scope to who asks for it', async () => {
    const auth = await start();
    const address = await new Ai(auth).asks();
    address.searchParams.set('scope', 'opportunities email');
    const back = await follow(await ada(auth), address);
    expect(back.origin + back.pathname).toBe('https://claude.example/callback');
    expect(back.searchParams.get('error')).toBe('invalid_scope');
  });
});

describe('the question', () => {
  test('says who asks, for which account, and the domain that the access is sent to', async () => {
    const auth = await start();
    const { asked } = await question(await ada(auth), await new Ai(auth).asks());
    expect(asked).toMatchObject({
      is: 'asked',
      name: 'Claude',
      sentTo: { is: 'site', domain: 'claude.example' },
      person: { publicName: 'Ada', email: 'ada@example.com' },
    });
  });

  test('says when it is a program on their own device', async () => {
    const auth = await start();
    const { asked } = await question(await ada(auth), await new Ai(auth, { receivesAt: 'http://localhost:53682/callback' }).asks());
    expect(asked).toMatchObject({ name: 'An AI that signs up', sentTo: { is: 'program', address: 'http://localhost:53682' } });
  });

  test('waits until whoever comes without a session has signed in', async () => {
    const auth = await start();
    const visitor = new Visitor(auth);
    const address = await new Ai(auth).asks();
    const signIn = await follow(visitor, address);
    expect(signIn.pathname).toBe('/sign-in');
    expect([...signIn.searchParams.keys()]).toEqual(['next']);

    await visitor.signIn('ada@example.com', 'Ada');
    const { asked } = await question(visitor, new URL(signIn.searchParams.get('next')!, techie));
    expect(asked).toMatchObject({ is: 'asked', name: 'Claude' });
  });

  test('comes back too if the session ends while it is open', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const page = await follow(visitor, await new Ai(auth).asks());
    await visitor.signOut();
    const again = await askedConnection(auth, visitor.headers, page.searchParams);
    if (again.is !== 'signed-out') throw new Error(again.is);
    await visitor.signIn('ada@example.com');
    expect((await question(visitor, new URL(again.next, techie))).asked).toMatchObject({ is: 'asked' });
  });

  test('is not worth anything if someone changes it, or after an hour', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const { page } = await question(visitor, await new Ai(auth).asks());
    const confirmed = (await visitor.person())!.id;
    const answer = (query: URLSearchParams) =>
      answerConnection(auth, { query, accept: true, confirmed, headers: visitor.headers, now: clock() });

    const changed = new URLSearchParams(page.searchParams);
    changed.set('redirect_uri', 'https://evil.example/callback');
    expect(await answer(changed)).toEqual({ is: 'not-asked' });

    vi.advanceTimersByTime(61 * minute);
    expect(await answer(page.searchParams)).toEqual({ is: 'not-asked' });
    expect(await auth.database.$count(oauthConsent)).toBe(0);
  });

  test('is for the account that was shown, and no other', async () => {
    const auth = await start();
    const eve = new Visitor(auth);
    await eve.signIn('eve@example.com', 'Eve');
    const { page } = await question(await ada(auth), await new Ai(auth).asks());
    const confirmed = 'the-id-of-ada';
    const given = { query: page.searchParams, accept: true, confirmed, headers: eve.headers, now };
    expect(await answerConnection(auth, given)).toEqual({ is: 'not-asked' });
  });

  test('is only accepted within 10 minutes of signing in, and using Techie is not signing in', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const confirmed = (await visitor.person())!.id;
    const accept = (page: URL) =>
      answerConnection(auth, { query: page.searchParams, accept: true, confirmed, headers: visitor.headers, now: clock() });

    vi.advanceTimersByTime(9 * minute);
    const early = await question(visitor, await new Ai(auth).asks());
    expect(early.asked).toMatchObject({ is: 'asked', recent: true });
    vi.advanceTimersByTime(2 * minute);
    await visitor.visit();
    // The page was drawn in time, but the answer comes late.
    expect(await accept(early.page)).toEqual({ is: 'not-recent' });
    const { asked } = await question(visitor, await new Ai(auth).asks());
    expect(asked).toMatchObject({ is: 'asked', recent: false, person: { publicName: 'Ada' } });
    expect(await auth.database.$count(oauthConsent)).toBe(0);

    if (asked.is !== 'asked') throw new Error(asked.is);
    await visitor.signOut();
    await visitor.signIn('ada@example.com');
    const again = await question(visitor, new URL(asked.next, techie));
    expect(again.asked).toMatchObject({ is: 'asked', recent: true, name: 'Claude' });
    expect(await accept(again.page)).toMatchObject({ is: 'answered' });
  });

  test('connects once, however many times the button is pressed at once', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const confirmed = (await visitor.person())!.id;
    const ai = new Ai(auth);
    const page = await follow(visitor, await ai.asks());
    const press = () => answerConnection(auth, { query: page.searchParams, accept: true, confirmed, headers: visitor.headers, now: clock() });

    const pressed = await Promise.all([press(), press(), press(), press()]);
    const answered = pressed.flatMap((one) => (one.is === 'answered' ? [one.address] : []));
    expect(answered.length).toBeGreaterThan(0);
    expect(pressed.filter(({ is }) => is !== 'answered')).toEqual(Array(pressed.length - answered.length).fill({ is: 'not-asked' }));
    expect(await auth.database.$count(oauthConsent)).toBe(1);
    await ai.receives(new URL(answered.at(-1)!));
    expect(await enters(ai)).toBe(true);
  });

  test('connects many programs at once, more than the connections to the database', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ais = Array.from({ length: 14 }, (_, i) => new Ai(auth, { ip: `203.0.113.${i + 1}` }));
    const pages: URL[] = [];
    for (const ai of ais) pages.push(await follow(visitor, await ai.asks()));

    const back = await Promise.all(pages.map((page) => answers(visitor, page)));
    expect(await auth.database.$count(oauthConsent)).toBe(ais.length);
    for (const [i, ai] of ais.entries()) {
      await ai.receives(back[i]!);
      expect(await enters(ai)).toBe(true);
    }
  });

  test('is about whoever signs in, also if it is another account than before', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    vi.advanceTimersByTime(11 * minute);
    const { page, asked } = await question(visitor, await new Ai(auth).asks());
    if (asked.is !== 'asked') throw new Error(asked.is);
    await visitor.signOut();
    await visitor.signIn('eve@example.com', 'Eve');

    // The page that Ada left open is worth nothing to Eve.
    const given = { query: page.searchParams, accept: true, confirmed: asked.person.id, headers: visitor.headers, now: clock() };
    expect(await answerConnection(auth, given)).toEqual({ is: 'not-asked' });
    const ofEve = await question(visitor, new URL(asked.next, techie));
    expect(ofEve.asked).toMatchObject({ is: 'asked', recent: true, person: { publicName: 'Eve' } });
  });

  test('can be refused however long ago they signed in', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    vi.advanceTimersByTime(11 * minute);
    const back = await answers(visitor, await follow(visitor, await new Ai(auth).asks()), false);
    expect(back.searchParams.get('error')).toBe('access_denied');
    expect(await auth.database.$count(oauthConsent)).toBe(0);
  });

  test('with a no, tells the AI and connects nothing', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const back = await answers(visitor, await follow(visitor, await new Ai(auth).asks()), false);
    expect(back.origin).toBe('https://claude.example');
    expect(back.searchParams.get('error')).toBe('access_denied');
    expect(await auth.database.$count(oauthConsent)).toBe(0);
  });

  test('is asked every time, even by an AI that is already connected', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    await connect(visitor, new Ai(auth));
    for (const prompt of ['', 'none', 'login']) {
      const address = await new Ai(auth).asks();
      if (prompt) address.searchParams.set('prompt', prompt);
      expect((await follow(visitor, address)).pathname).toBe('/connect');
    }
  });
});

describe('someone without an account', () => {
  beforeEach(() => void vi.stubGlobal('fetch', fetchWithPretendGoogle(() => Promise.reject(new Error('Only Google is asked')))));
  afterEach(() => void vi.unstubAllGlobals());

  const noether = { sub: '100', email: 'noether@gmail.com', email_verified: true, name: 'Emmy', picture: '' };
  const hipatia = { ...noether, sub: '200', email: 'hipatia@example.com' };

  /** Someone who comes from their AI, and where they are going once they have signed in. */
  async function comesFromAi() {
    const auth = await start();
    const visitor = new Visitor(auth);
    const ai = new Ai(auth);
    const next = (await follow(visitor, await ai.asks())).searchParams.get('next')!;
    const left = async () => {
      const tables = { user, session, account, oauthConsent, oauthRefreshToken, oauthAccessToken };
      const counts = Object.entries(tables).map(async ([name, table]) => [name, await auth.database.$count(table)] as const);
      return Object.fromEntries((await Promise.all(counts)).filter(([, count]) => count > 0));
    };
    return { visitor, ai, next, left };
  }

  test.each([
    ['a code', async (visitor: Visitor) => void (await visitor.signIn('ada@example.com', 'Ada')), 'ada@example.com'],
    [
      'Google',
      async (visitor: Visitor, next: string) => {
        expect(await visitor.useGoogle(noether, { next })).toMatchObject({ is: 'new', next });
        await visitor.createAccount({ publicName: 'Emmy' });
      },
      noether.email,
    ],
    [
      'Google and a code',
      async (visitor: Visitor, next: string) => {
        expect(await visitor.useGoogle(hipatia, { next })).toMatchObject({ is: 'not-vouched', next });
        await visitor.signIn(hipatia.email, 'Hipatia');
      },
      hipatia.email,
    ],
  ])('creates it with %s and connects, even if the question had expired', async (_, signUp, email) => {
    const { visitor, ai, next } = await comesFromAi();
    // Longer than a question can be open.
    vi.advanceTimersByTime(70 * minute);
    await signUp(visitor, next);
    const { page, asked } = await question(visitor, new URL(next, techie));
    expect(asked).toMatchObject({ is: 'asked', recent: true, person: { email } });
    await ai.receives(await answers(visitor, page));
    expect(await enters(ai)).toBe(true);
  });

  test('leaves nothing behind at any step before creating it', async () => {
    const { visitor, next, left } = await comesFromAi();
    expect(await left()).toEqual({});
    await visitor.askForCode('ada@example.com');
    expect(await left()).toEqual({});
    expect(await visitor.enterCode('ada@example.com', visitor.code)).toMatchObject({ is: 'new' });
    expect(await left()).toEqual({});
    expect(await visitor.createAccount({ fourteenOrOlder: false })).toMatchObject({ is: 'incomplete' });
    expect(await left()).toEqual({});

    expect(await visitor.comeBack(refuseAtGoogle(await visitor.pressGoogle(next)))).toMatchObject({ is: 'cancelled', next });
    expect(await visitor.useGoogle(hipatia, { next })).toMatchObject({ is: 'not-vouched' });
    expect(await visitor.useGoogle(noether, { next })).toMatchObject({ is: 'new' });
    expect(await left()).toEqual({});
  });

  test('keeps the one they have created if they then say no, with nothing connected', async () => {
    const { visitor, next, left } = await comesFromAi();
    await visitor.signIn('ada@example.com', 'Ada');
    const { page } = await question(visitor, new URL(next, techie));
    expect(await left()).toEqual({ user: 1, session: 1 });
    expect((await answers(visitor, page, false)).searchParams.get('error')).toBe('access_denied');
    expect(await left()).toEqual({ user: 1, session: 1 });
  });
});

describe('an AI that signs up', () => {
  const register = (auth: Visitor['auth'], ip: string, headers: Record<string, string> = {}, more = {}) =>
    open(
      auth,
      new Request(`${techie}/api/auth/oauth2/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', [visitorIpHeader]: ip, ...headers },
        body: JSON.stringify({ client_name: 'One', redirect_uris: ['https://one.example/back'], token_endpoint_auth_method: 'none', ...more }),
      }),
    );

  test('can only do it 20 times an hour from one IP', async () => {
    const auth = await start();
    for (let time = 0; time < 20; time++) expect((await register(auth, '203.0.113.1')).status).toBeLessThan(300);
    // Any other header is of whoever sends it.
    const refused = await register(auth, '203.0.113.1', { 'x-forwarded-for': '203.0.113.9' });
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('3600');
    expect((await register(auth, '203.0.113.2')).status).toBeLessThan(300);

    vi.advanceTimersByTime(60 * minute);
    expect((await register(auth, '203.0.113.1')).status).toBeLessThan(300);
  });

  test.each(['http://evil.example/back', 'javascript:alert(1)', 'data:text/html,hi'])('cannot receive its access at %s', async (address) => {
    const auth = await start();
    const refused = await register(auth, '203.0.113.1', {}, { redirect_uris: [address] });
    expect(refused.status).toBe(400);
  });

  test('cannot make Techie call an address when the person signs out', async () => {
    const auth = await start();
    const logout = { backchannel_logout_uri: 'https://inside.example/', backchannel_logout_session_required: true };
    expect((await register(auth, '203.0.113.1', {}, logout)).status).toBeLessThan(300);
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    const body = new URLSearchParams({ redirect_uris: 'https://one.example/back', ...logout, backchannel_logout_session_required: 'true' });
    const address = `${techie}/api/auth/oauth2/register`;
    expect((await open(auth, new Request(address, { method: 'POST', headers: form, body }))).status).toBe(400);
    expect(await auth.database.select({ calls: oauthClient.backchannelLogoutUri }).from(oauthClient)).toEqual([{ calls: null }]);
  });

  test('has the limit that is set', async () => {
    const auth = await start({ registrationsPerVisitorHour: 1 });
    expect((await register(auth, '203.0.113.1')).status).toBeLessThan(300);
    expect((await register(auth, '203.0.113.1')).status).toBe(429);
  });

  test('belongs to nobody, even from a browser with a session', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    await register(auth, '203.0.113.1', { cookie: visitor.headers.get('cookie')!, origin: techie });
    expect(await auth.database.select({ owner: oauthClient.userId }).from(oauthClient)).toEqual([{ owner: null }]);
  });

  test('cannot send more than what it takes to describe itself', async () => {
    const refused = await register(await start(), '203.0.113.1', {}, { client_name: 'a'.repeat(40_000) });
    expect(refused.status).toBe(413);
  });
});

describe('an AI that says where it describes itself', () => {
  /** Something of our own network, that notes who knocks. */
  async function inside() {
    let knocks = 0;
    const server = createServer((socket) => {
      knocks++;
      socket.destroy();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    onTestFinished(() => void server.close());
    return { port: (server.address() as { port: number }).port, knocks: () => knocks };
  }

  test('cannot make Techie look inside its own network', async () => {
    const { port, knocks } = await inside();
    // As it runs for real: nothing here answers instead of the internet.
    const auth = authOver((await start()).database);
    const visitor = await ada(auth);
    for (const host of ['127.0.0.1', 'localhost', '[::1]', '[::ffff:127.0.0.1]', '2130706433', '10.0.0.1', '192.168.1.1', '169.254.169.254', 'db.internal']) {
      const address = new URL(`${techie}/api/auth/oauth2/authorize`);
      address.search = String(
        new URLSearchParams({
          client_id: `https://${host}:${port}/client.json`,
          redirect_uri: 'https://evil.example/back',
          response_type: 'code',
          code_challenge: 'a'.repeat(43),
          code_challenge_method: 'S256',
        }),
      );
      const end = await follow(visitor, address);
      expect(end.href, host).toMatch(/^https:\/\/techie\.example\/connect\/failed/);
    }
    expect(knocks()).toBe(0);
    expect(await auth.database.$count(oauthClient)).toBe(0);
  });

  test('nor with a name that leads there', async () => {
    const { port, knocks } = await inside();
    const { fetchClientMetadataResource } = await import('@better-auth/cimd/node');
    const { default: dns } = await import('node:dns/promises');
    const { syncBuiltinESMExports } = await import('node:module');
    const real = dns.lookup;
    dns.lookup = (async () => [{ address: '127.0.0.1', family: 4 }]) as unknown as typeof dns.lookup;
    syncBuiltinESMExports();
    onTestFinished(() => {
      dns.lookup = real;
      syncBuiltinESMExports();
    });
    await expect(fetchClientMetadataResource(`https://rebound.example:${port}/client.json`)).rejects.toThrow(/public/);
    expect(knocks()).toBe(0);
  });
});

describe('an address that the browser would run or open by itself', () => {
  const id = 'https://ai.example/client.json';
  const good = 'https://ai.example/back';
  const bad = [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'javascript://ai.example/%0Aalert(1)',
    'data:text/html,hi',
    'data://ai.example/text/html,hi',
    'vbscript:msgbox(1)',
    'vbscript://ai.example/x',
    'file:///etc/passwd',
    'file://ai.example/back',
    'blob:https://ai.example/2c1b0a',
    'filesystem:https://ai.example/temporary/a',
    'about:blank',
    'view-source:https://ai.example/back',
  ];
  const describing = (redirectUris: string[]) =>
    createTestAuth(undefined, {
      readProgram: async () =>
        Response.json({
          client_id: id,
          client_name: 'Claude',
          redirect_uris: redirectUris,
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }),
    });
  const asking = (redirectUri: string) =>
    new URL(
      `${techie}/api/auth/oauth2/authorize?${new URLSearchParams({
        client_id: id,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: 'a'.repeat(43),
        code_challenge_method: 'S256',
      })}`,
    );
  const failed = /^https:\/\/techie\.example\/connect\/failed/;

  test('cannot be registered, alone or beside a good one', async () => {
    const auth = await start({ registrationsPerVisitorHour: 100 });
    for (const address of bad) {
      for (const addresses of [[address], [good, address]]) {
        const body = JSON.stringify({ client_name: 'Claude', redirect_uris: addresses, token_endpoint_auth_method: 'none' });
        const headers = { 'content-type': 'application/json', [visitorIpHeader]: '203.0.113.1' };
        const refused = await open(auth, new Request(`${techie}/api/auth/oauth2/register`, { method: 'POST', headers, body }));
        expect(refused.status, address).toBe(400);
      }
    }
    expect(await auth.database.$count(oauthClient)).toBe(0);
  });

  test('cannot come in the document where an AI describes itself', async () => {
    for (const address of bad) {
      const auth = await describing([good, address]);
      const visitor = await ada(auth);
      for (const asked of [address, good]) expect((await follow(visitor, asking(asked))).href, address).toMatch(failed);
      expect(await auth.database.$count(oauthClient), address).toBe(0);
    }
  });

  test('cannot be asked for by an AI that described itself with a good one', async () => {
    const auth = await describing([good]);
    const visitor = await ada(auth);
    expect((await question(visitor, asking(good))).asked.is).toBe('asked');
    for (const address of bad) expect((await follow(visitor, asking(address))).href, address).toMatch(failed);
  });

  test('is not where the answer leads, even if it had been registered', async () => {
    const auth = await describing([good]);
    const visitor = await ada(auth);
    await follow(visitor, asking(good));
    await auth.database.update(oauthClient).set({ redirectUris: bad });
    const confirmed = (await visitor.person())!.id;
    for (const address of bad) {
      const page = await follow(visitor, asking(address));
      expect((await askedConnection(auth, visitor.headers, page.searchParams)).is, address).toBe('over');
      for (const accept of [true, false]) {
        const given = { query: page.searchParams, accept, confirmed, headers: visitor.headers, now };
        expect(await answerConnection(auth, given), address).toEqual({ is: 'not-asked' });
      }
    }
  });
});

describe('a connection', () => {
  test('ends at once when the person cuts it, and nothing brings back the old access', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = await connect(visitor, new Ai(auth));
    const old = { ...ai.tokens! };
    expect(await enters(ai)).toBe(true);

    await disconnect(auth.database, (await visitor.person())!, claude);
    const refused = await ai.call();
    expect(refused.status).toBe(401);
    expect(refused.headers.get('www-authenticate')).toContain('resource_metadata=');
    expect(await ai.renews()).toEqual({ status: 400, error: 'invalid_grant' });

    vi.advanceTimersByTime(minute);
    const again = await connect(visitor, new Ai(auth));
    expect(await enters(again)).toBe(true);
    expect((await again.call(old.access_token)).status).toBe(401);
    expect((await again.renews(old.refresh_token)).status).toBe(400);
  });

  test('does not come back with an access that was still on its way when it was cut', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = new Ai(auth);
    const back = await answers(visitor, await follow(visitor, await ai.asks()));
    await disconnect(auth.database, (await visitor.person())!, claude);
    await ai.receives(back);
    expect(await enters(ai)).toBe(false);

    vi.advanceTimersByTime(minute);
    await connect(visitor, new Ai(auth));
    expect((await ai.renews()).status).toBe(400);
    expect(await enters(ai)).toBe(false);
  });

  test('ends at once with the account', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = await connect(visitor, new Ai(auth));
    expect((await deleteAccount(auth, visitor.headers, (await visitor.person())!.id)).is).toBe('deleted');
    expect((await ai.call()).status).toBe(401);
    expect((await ai.renews()).status).toBe(400);
  });

  test('works from the very moment it is made', async () => {
    vi.setSystemTime(new Date(now.getTime() + 900));
    const auth = await start();
    expect(await enters(await connect(await ada(auth), new Ai(auth)))).toBe(true);
  });

  test('of one person has nothing to do with the same AI of another', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const eve = new Visitor(auth);
    await eve.signIn('eve@example.com', 'Eve');
    const [hers, ofEve] = [await connect(visitor, new Ai(auth)), await connect(eve, new Ai(auth))];
    await disconnect(auth.database, (await eve.person())!, claude);
    expect(await enters(hers)).toBe(true);
    expect(await enters(ofEve)).toBe(false);
  });

  test('outlives the session, and renews its access by itself', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = await connect(visitor, new Ai(auth));
    await visitor.signOut();
    expect(await enters(ai)).toBe(true);

    vi.advanceTimersByTime(61 * minute);
    expect((await ai.call()).status).toBe(401);
    expect(await ai.renews()).toEqual({ status: 200 });
    expect(await enters(ai)).toBe(true);
  });

  test('lasts 90 days from the last use, which is kept', async () => {
    const auth = await start();
    const ai = await connect(await ada(auth), new Ai(auth));
    const lastUse = async () => (await auth.database.select().from(oauthConsent))[0]?.lastUsedAt;
    expect(await lastUse()).toEqual(now);

    for (const uses of [1, 2]) {
      vi.advanceTimersByTime(90 * day - minute);
      expect(await ai.renews(), `use ${uses}`).toEqual({ status: 200 });
      expect(await enters(ai)).toBe(true);
      expect(await lastUse()).toEqual(clock());
    }

    // Renewing is not using.
    vi.advanceTimersByTime(89 * day);
    expect((await ai.renews()).status).toBe(200);
    vi.advanceTimersByTime(day);
    expect((await ai.renews()).status).toBe(200);
    expect(await enters(ai)).toBe(false);
    // It learns that it has to ask the person.
    expect(await ai.renews()).toEqual({ status: 400, error: 'invalid_grant' });
  });

  test('counts as a use of the account, which stays while the AI is used', async () => {
    const auth = await start();
    const ai = await connect(await ada(auth), new Ai(auth));
    const lastUse = async () => (await auth.database.select().from(user))[0]!.lastUsedAt;
    vi.advanceTimersByTime(60 * day);
    await ai.renews();
    expect(await lastUse()).toEqual(now);
    expect(await enters(ai)).toBe(true);
    expect(await lastUse()).toEqual(clock());
  });

  test('begins anew when it is made again after it ended', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    await connect(visitor, new Ai(auth));
    vi.advanceTimersByTime(91 * day);
    await visitor.signIn('ada@example.com');
    expect(await enters(await connect(visitor, new Ai(auth)))).toBe(true);
    const kept = await auth.database.select().from(oauthConsent);
    expect(kept).toMatchObject([{ createdAt: clock(), lastUsedAt: clock() }]);
  });

  test('lasts the same for an older client, which asks for less than it needs', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = new Ai(auth, { protocol: 'older' });
    const address = await ai.asks();
    expect(address.searchParams.get('scope')).toBe('opportunities');
    address.searchParams.delete('resource');
    await ai.receives(await answers(visitor, await follow(visitor, address)));
    expect(ai.tokens!.scope).toBe('opportunities offline_access');

    vi.advanceTimersByTime(61 * minute);
    expect(await ai.renews()).toEqual({ status: 200 });
    expect(await enters(ai)).toBe(true);
  });

  test('is not opened by the access of anyone else, nor from a page of another site', async () => {
    const auth = await start();
    const ai = await connect(await ada(auth), new Ai(auth));
    expect((await ai.call('made-up')).status).toBe(401);
    const [head, , signature] = ai.tokens!.access_token.split('.');
    const body = Buffer.from(JSON.stringify({ sub: 'someone', azp: claude, scope: 'opportunities' })).toString('base64url');
    expect((await ai.call([head, body, signature].join('.'))).status).toBe(401);
    expect((await ai.call(undefined, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await ai.call(undefined, { origin: techie })).status).toBe(200);
  });

  test('says nothing about the person to the AI, except the id that its access is for', async () => {
    const auth = await start();
    const visitor = new Visitor(auth);
    // Too long to come out by chance among the random letters.
    await visitor.signIn('lovelace@example.com', 'Lovelace');
    const { id } = (await visitor.person())!;
    const ai = new Ai(auth);
    const back = await answers(visitor, await follow(visitor, await ai.asks()));
    await ai.receives(back);

    const { access_token, refresh_token, ...readable } = ai.tokens!;
    const pieces = [...access_token.split('.'), ...refresh_token!.split('.'), ...back.searchParams.values()];
    const decoded = pieces.map((piece) => Buffer.from(piece, 'base64url').toString());
    const received = [...pieces, ...decoded, JSON.stringify(readable), back.href].join('\n');
    expect(received).not.toMatch(/lovelace/i);
    expect(JSON.parse(decoded[1]!)).toMatchObject({ sub: id });
    expect(received.split(id)).toHaveLength(2);
  });
});

describe('cleaning up', () => {
  const programs = async (auth: Visitor['auth']) => (await auth.database.select().from(oauthClient)).map(({ name }) => name).sort();

  test('takes away the programs that nobody has connected in a month', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = await connect(visitor, new Ai(auth));
    await new Ai(auth, {}).asks();
    vi.advanceTimersByTime(29 * day);
    await forgetUnusedConnections(auth.database, clock());
    expect(await programs(auth)).toEqual(['An AI that signs up', 'Claude']);

    vi.advanceTimersByTime(day);
    for (const time of [1, 2]) {
      expect(await forgetUnusedConnections(auth.database, clock())).toEqual({ connections: 0, programs: time === 1 ? 1 : 0 });
      expect(await programs(auth), `time ${time}`).toEqual(['Claude']);
    }
    await ai.renews();
    expect(await enters(ai)).toBe(true);
  });

  test('takes away the connections that have ended, and the AI can be connected again', async () => {
    const auth = await start();
    const visitor = await ada(auth);
    const ai = await connect(visitor, new Ai(auth));
    vi.advanceTimersByTime(90 * day);
    expect(await forgetUnusedConnections(auth.database, clock())).toEqual({ connections: 1, programs: 1 });
    expect(await auth.database.$count(oauthConsent)).toBe(0);
    expect(await programs(auth)).toEqual([]);
    expect((await ai.renews()).status).toBe(400);

    await visitor.signIn('ada@example.com');
    expect(await enters(await connect(visitor, new Ai(auth)))).toBe(true);
    expect(await auth.database.$count(oauthClient, eq(oauthClient.clientId, claude))).toBe(1);
  });
});

describe('a failure of the OAuth server', () => {
  test('that nobody expects leaves a sign and a line in the logs, with nothing of the program', async () => {
    const auth = await start();
    const { signs, logs } = watchFailures();
    await auth.database.$client.query(`alter table oauth_client add constraint nothing check (name = 'Nothing')`);
    const asked = { client_name: 'The AI of Ada', redirect_uris: ['http://localhost:53682/callback'], token_endpoint_auth_method: 'none' };
    const answer = await new Ai(auth).fetch(`${techie}/api/auth/oauth2/register`, { method: 'POST', body: JSON.stringify(asked) });
    expect(answer.status).toBe(500);
    expect(await answer.json()).toEqual({ error: 'server_error', error_description: 'Something failed inside Techie. Try again later.' });
    expect(signs()).toEqual(['error']);
    expect(logs()).toEqual([expect.stringContaining('/api/auth/oauth2/register: 23514, nothing: insert into "oauth_client"')]);
    expect(logs()[0]).not.toContain('Ada');
  });

  test('is not what it refuses', async () => {
    const auth = await start();
    const ai = await connect(await ada(auth), new Ai(auth));
    const { signs, logs } = watchFailures();
    expect((await ai.renews('made-up')).error).toBe('invalid_grant');
    expect((await ai.fetch(`${techie}/api/auth/oauth2/register`, { method: 'POST', body: '{}' })).status).toBe(400);
    expect([...signs(), ...logs()]).toEqual([]);
  });

  test('with another AUTH_SECRET is that no AI renews its access, unless the keys of before were deleted', async () => {
    const auth = await start();
    const person = await ada(auth);
    const [early, late] = [await connect(person, new Ai(auth)), await connect(person, new Ai(auth, {}))];
    const after = authOver(auth.database, undefined, { readProgram: readClaude, secret: 'another-one-for-the-tests-long-enough' });
    const withAnother = ({ tokens, program, kind }: Ai) => Object.assign(new Ai(after, kind), { tokens, program });
    const { signs, logs } = watchFailures();
    expect(await withAnother(early).renews()).toEqual({ status: 500, error: 'server_error' });
    expect(signs()).toEqual(['error']);
    expect(logs()).toEqual(['Better Auth failed at /api/auth/oauth2/token: BetterAuthError']);

    // What `production/README.md` says to do. The one that tried before has to connect again.
    await auth.database.$client.query('delete from jwks');
    const same = withAnother(late);
    expect(await same.renews()).toEqual({ status: 200 });
    expect(await enters(same)).toBe(true);
    expect(await withAnother(early).renews()).toEqual({ status: 400, error: 'invalid_grant' });
  });
});

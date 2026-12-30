import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { signUp } from './account';
import { pretendGoogle } from './google-page';
import { visitorAt } from './known-proxy';

test.use({ timezoneId: 'Europe/Madrid', ...visitorAt('198.51.100.47') });

/** A program on this device that wants to connect, as Claude Code does: it signs up and waits at a port. */
async function program(request: APIRequestContext, name: string) {
  const received: URL[] = [];
  const server = createServer((asked, answer) => {
    const address = new URL(asked.url!, 'http://127.0.0.1');
    if (address.pathname === '/callback') received.push(address);
    answer.end('You can go back to your AI.');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const receivesAt = `http://127.0.0.1:${(server.address() as { port: number }).port}/callback`;

  const registered = await request.post('/api/auth/oauth2/register', {
    data: { client_name: name, redirect_uris: [receivesAt], grant_types: ['authorization_code', 'refresh_token'], token_endpoint_auth_method: 'none' },
  });
  expect(registered.ok()).toBe(true);
  const { client_id: id } = (await registered.json()) as { client_id: string };
  const verifier = randomBytes(32).toString('base64url');
  const asks = new URLSearchParams({
    client_id: id,
    redirect_uri: receivesAt,
    response_type: 'code',
    scope: 'opportunities',
    state: 'its-state',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  return {
    receivesAt,
    received,
    address: `/api/auth/oauth2/authorize?${asks}`,
    stop: () => void server.close(),
    /** Changes what it received for its access. */
    access: async () => {
      const form = { grant_type: 'authorization_code', code: received[0]!.searchParams.get('code')!, code_verifier: verifier, client_id: id, redirect_uri: receivesAt };
      const answer = await request.post('/api/auth/oauth2/token', { form });
      return (await answer.json()) as { access_token: string; refresh_token: string };
    },
  };
}

const address = (name: string) => `${name}-${randomBytes(4).toString('hex')}@example.com`;
const connect = (page: Page) => page.getByRole('button', { name: 'Connect' });

test('a person without a session connects a program of their device, and it adds an Opportunity and changes it', async ({ page, request, baseURL }) => {
  const ai = await program(request, 'Claude Code');
  const email = address('connects');
  await page.goto(ai.address);
  await signUp(page, email, 'Connects an AI');

  await expect(page.getByRole('heading', { name: 'Connect an AI to Techie' })).toBeVisible();
  await expect(page.getByText('It says it is Claude Code')).toContainText(`Connects an AI, ${email}`);
  await expect(page.getByText('See, create and edit your Opportunities.')).toBeVisible();
  await expect(page.getByText('Delete or publish them, see your email or change your account.')).toBeVisible();
  await expect(page.getByText('The access is sent to')).toContainText(`a program on this device, at ${new URL(ai.receivesAt).origin}`);
  await expect(page.getByText('Connect only if you have just started it yourself.')).toBeVisible();

  await connect(page).click();
  await expect(page.getByText('You can go back to your AI.')).toBeVisible();
  expect(ai.received).toHaveLength(1);
  expect(ai.received[0]!.searchParams.get('state')).toBe('its-state');

  const access = await ai.access();
  expect(access.refresh_token).toBeTruthy();
  const client = new Client({ name: 'an-ai', version: '1.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', baseURL), { requestInit: { headers: { authorization: `Bearer ${access.access_token}` } } }));
  const found = await client.callTool({ name: 'find_opportunities', arguments: {} });
  expect(JSON.parse((found.content as { text: string }[])[0]!.text)).toMatchObject({ today: '2027-03-06', total: 0 });
  const written = { title: 'Beca Aurora', application_window: { closes: { date: '2027-03-20' } } };
  const added = await client.callTool({ name: 'create_opportunity', arguments: written });
  const { id, url } = JSON.parse((added.content as { text: string }[])[0]!.text) as { id: string; url: string };

  // The address that the AI gives to the person.
  await page.goto(url);
  const details = page.getByRole('dialog', { name: 'Details' });
  await expect(details.getByRole('heading', { name: 'Beca Aurora' })).toBeVisible();
  await expect(details.getByRole('definition').filter({ hasText: 'Claude Code' })).toHaveText('Claude Code, Sat 6 Mar 2027');
  await expect(details.getByText('Added by')).toBeVisible();
  await expect(details.getByText('Edited by')).toBeHidden();

  await client.callTool({ name: 'update_opportunity', arguments: { id, title: 'Beca Boreal', status: 'applied' } });
  await client.close();
  await page.reload();
  await expect(details.getByRole('heading', { name: 'Beca Boreal' })).toBeVisible();
  await expect(details.locator('dl > div').filter({ hasText: 'Edited by' })).toContainText('Claude Code, Sat 6 Mar 2027');
  ai.stop();
});

test.describe('a new person who reads Spanish', () => {
  test.use({ locale: 'es-ES', ...visitorAt('198.51.100.48') });

  test('creates their account with Google and goes on with the connection, however long Google takes', async ({ page, context, request }) => {
    const ai = await program(request, 'Claude Code');
    const email = 'ada.connects@gmail.com';
    await pretendGoogle(page, { sub: '100000000000000000048', email, email_verified: true, name: 'Augusta', picture: '' });
    await page.goto(ai.address);
    const google = page.getByRole('button', { name: 'Continuar con Google' });
    await google.click();
    await page.getByRole('link', { name: 'Cancel' }).click();
    await google.click();
    await expect(page.getByRole('link', { name: 'Accept' })).toBeVisible();
    // After 10 minutes, the browser forgets what waited for Google.
    await context.clearCookies({ name: /oauth_state/ });
    await page.getByRole('link', { name: 'Accept' }).click();
    await expect(page.getByText('No ha funcionado con Google.')).toBeVisible();
    await google.click();
    await page.getByRole('link', { name: 'Accept' }).click();

    await page.getByLabel('Nombre público').fill('Conecta con Google');
    await page.getByLabel('Tengo 14 años o más').check();
    await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
    await expect(page.getByRole('heading', { name: 'Conectar una IA a Techie' })).toBeVisible();
    await expect(page.getByText('Dice que es Claude Code')).toContainText(`Conecta con Google, ${email}`);
    await page.getByRole('button', { name: 'Conectar' }).click();
    await expect(page.getByText('You can go back to your AI.')).toBeVisible();
    expect((await ai.access()).refresh_token).toBeTruthy();
    ai.stop();
  });
});

test('a person says no, and the program is told', async ({ page, request }) => {
  const ai = await program(request, 'Claude Code');
  await page.goto('/sign-in');
  await signUp(page, address('refuses'), 'Refuses an AI');
  await expect(page).toHaveURL('/');
  await page.goto(ai.address);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('You can go back to your AI.')).toBeVisible();
  expect(ai.received.map(({ searchParams }) => searchParams.get('error'))).toEqual(['access_denied']);
  ai.stop();
});

test('from an empty Timeline, a person learns how to connect an AI, sees it and cuts it at once', async ({ page, request, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await page.goto('/sign-in');
  await signUp(page, address('learns'), 'Learns to connect');
  await page.getByRole('link', { name: 'Connect your AI' }).click();
  await expect(page).toHaveURL('/settings/connected-ais');
  await expect(page.getByText('No AI is connected.')).toBeVisible();

  await page.getByRole('button', { name: 'Copy the address' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Copied.' })).toBeVisible();
  expect(await copied()).toBe(`${baseURL}/mcp`);
  for (const [name, says] of [
    ['Claude', 'Add custom connector'],
    ['Claude Code', 'Authenticate'],
    ['ChatGPT', 'Add custom MCP server'],
    ['Another AI', 'remote MCP server'],
  ] as const) {
    await page.locator('summary').filter({ hasText: new RegExp(`^${name}$`) }).click();
    await expect(page.getByText(says)).toBeVisible();
    if (name !== 'Claude Code') continue;
    await page.getByRole('button', { name: 'Copy the command' }).click();
    await expect.poll(copied).toBe(`claude mcp add --transport http --scope user techie ${baseURL}/mcp`);
  }

  // Two that say the same name.
  const [mine, other] = [await program(request, 'Claude Code'), await program(request, 'Claude Code')];
  const given: { access_token: string }[] = [];
  for (const ai of [mine, other]) {
    await page.goto(ai.address);
    await connect(page).click();
    await expect(page.getByText('You can go back to your AI.')).toBeVisible();
    given.push(await ai.access());
    ai.stop();
  }
  const opens = async ({ access_token }: { access_token: string }) => {
    const headers = { authorization: `Bearer ${access_token}`, accept: 'application/json, text/event-stream' };
    return (await request.post('/mcp', { headers, data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).status();
  };
  for (const one of given) expect(await opens(one)).toBe(200);

  await page.goto('/settings');
  await expect(page.getByText('2 AIs are connected.')).toBeVisible();
  await page.getByRole('link', { name: 'See your AIs' }).click();
  const list = page.getByRole('list', { name: 'Connected AIs' }).getByRole('listitem');
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText('Its access can be sent to a program on one of your devices.');
  // Better Auth writes this one, with the clock of the computer.
  await expect(list.first()).toContainText(/Connected on \w{3} \d+ \w{3} \d{4} at \d\d:\d\d\./);
  await expect(list.first()).toContainText('Last used on Sat 6 Mar 2027 at 21:00');

  await page.getByRole('button', { name: 'Disconnect Claude Code' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Claude Code is disconnected.' })).toBeVisible();
  await expect(list).toHaveCount(1);
  expect((await Promise.all(given.map(opens))).sort()).toEqual([200, 401]);
});

test('whoever is not signed in comes to the list after signing in', async ({ page }) => {
  await page.goto('/settings/connected-ais');
  await signUp(page, address('comes'), 'Comes to the list');
  await expect(page).toHaveURL('/settings/connected-ais');
});

test('no other site can show the question inside a page of its own', async ({ request }) => {
  const answer = await request.get('/connect');
  expect(answer.headers()['content-security-policy']).toBe("frame-ancestors 'none'");
  expect(await answer.text()).toContain('This request no longer works');
});

test('what cannot be connected says so in the language of the person', async ({ page, context, baseURL }) => {
  await page.goto('/api/auth/oauth2/authorize?client_id=nobody&response_type=code');
  await expect(page.getByRole('heading', { name: 'This AI cannot be connected' })).toBeVisible();
  await context.addCookies([{ name: 'language', value: 'es', url: baseURL! }]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No se puede conectar esta IA' })).toBeVisible();
});

test('without an access, /mcp says where to ask for one', async ({ request, baseURL }) => {
  const refused = await request.post('/mcp', { data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
  expect(refused.status()).toBe(401);
  const where = /resource_metadata="([^"]+)"/.exec(refused.headers()['www-authenticate']!)![1]!;
  expect(where).toBe(`${baseURL}/.well-known/oauth-protected-resource/mcp`);
  const { authorization_servers: servers } = (await (await request.get(where)).json()) as { authorization_servers: string[] };
  expect(servers).toEqual([`${baseURL}/api/auth`]);
  const described = await request.get('/.well-known/oauth-authorization-server/api/auth');
  expect(await described.json()).toMatchObject({ issuer: servers[0] });
  expect((await request.get('/api/auth/jwks')).ok()).toBe(true);
  expect((await request.get('/mcp')).status()).toBe(405);
});

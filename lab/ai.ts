import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { Client as OldClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport as OldTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Lab, Visitor } from './visitor.ts';

export const claudeCode = 'https://claude.ai/oauth/claude-code-client-metadata';
type Tokens = { access_token: string; refresh_token?: string; scope?: string };
type Options = { metadata?: string; protocol: '2026-07-28' | 'v1 SDK'; scope?: string };

/** A scripted AI: the official SDK, and a place to keep what it is given. */
export class Ai {
  redirect = 'http://localhost:53682/callback';
  tokens?: Tokens;
  client?: { client_id: string };
  goTo?: URL;
  #verifier = '';
  options: Options;
  lab: Lab;
  /** Its requests leave from the network address of this visitor. */
  from: Visitor;

  constructor(from: Visitor, options: Options) {
    this.from = from;
    this.lab = from.lab;
    this.options = options;
  }

  get provider(): OAuthClientProvider {
    return {
      redirectUrl: this.redirect,
      clientMetadataUrl: this.options.metadata,
      clientMetadata: {
        client_name: 'Scripted AI',
        redirect_uris: [this.redirect],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        ...(this.options.scope && { scope: this.options.scope }),
      },
      state: () => 'state-of-the-client',
      clientInformation: () => this.client,
      saveClientInformation: (client) => void (this.client = client),
      tokens: () => this.tokens && { token_type: 'Bearer', ...this.tokens },
      saveTokens: (tokens) => void (this.tokens = tokens),
      redirectToAuthorization: (url) => void (this.goTo = url),
      saveCodeVerifier: (verifier) => void (this.#verifier = verifier),
      codeVerifier: () => this.#verifier,
    };
  }

  #plain = (url: string | URL, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('cf-connecting-ip', this.from.ip);
    return fetch(url, { ...init, headers });
  };

  #transport() {
    const options = { authProvider: this.provider, fetch: this.#plain };
    const url = new URL(`${this.lab.url}/mcp`);
    return this.options.protocol === 'v1 SDK'
      ? new OldTransport(url, options as ConstructorParameters<typeof OldTransport>[1])
      : new StreamableHTTPClientTransport(url, options);
  }

  /** Tries without permission and gives the address where the person has to say yes. */
  async ask(): Promise<URL> {
    try {
      await this.call();
    } catch (error) {
      if (this.goTo && (error instanceof UnauthorizedError || (error as Error).name === 'UnauthorizedError' || /unauthorized/i.test(String(error)))) return this.goTo;
      throw error;
    }
    throw new Error('It was let in without permission');
  }

  /** The browser came back here. */
  async receive(back: URL) {
    if (back.searchParams.get('state') !== 'state-of-the-client') throw new Error('Wrong state');
    const transport = this.#transport();
    if (transport instanceof StreamableHTTPClientTransport) await transport.finishAuth(back.searchParams);
    else await transport.finishAuth(back.searchParams.get('code')!);
  }

  async call() {
    const about = { name: 'scripted-ai', version: '1.0.0' };
    if (this.options.protocol === 'v1 SDK') {
      const client = new OldClient(about);
      await client.connect(this.#transport() as OldTransport);
      const { tools } = await client.listTools();
      const result = await client.callTool({ name: 'who_am_i', arguments: { greeting: 'hola' } });
      await client.close();
      return read(tools, result);
    }
    const client = new Client(about, { versionNegotiation: { mode: { pin: this.options.protocol } } });
    await client.connect(this.#transport() as StreamableHTTPClientTransport);
    const { tools } = await client.listTools();
    const result = await client.callTool({ name: 'who_am_i', arguments: { greeting: 'hola' } });
    await client.close();
    return read(tools, result);
  }

  /** One raw call with a token, and the status of the answer. */
  raw = (token: string | undefined, headers: Record<string, string> = {}, body: unknown = { jsonrpc: '2.0', id: 1, method: 'tools/list' }) =>
    this.#plain(`${this.lab.url}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(token && { authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: JSON.stringify(body),
    });

  async refresh(token = this.tokens?.refresh_token) {
    const response = await this.#plain(`${this.lab.url}/api/auth/oauth2/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token ?? '', client_id: this.client!.client_id }),
    });
    const body = (await response.json()) as Tokens & { error?: string };
    if (response.ok) this.tokens = body;
    return { status: response.status, error: body.error };
  }
}

function read(tools: { name: string }[], result: unknown) {
  const [first] = (result as { content: { text: string }[] }).content;
  return { tools: tools.map(({ name }) => name), said: JSON.parse(first!.text) as Record<string, string> };
}

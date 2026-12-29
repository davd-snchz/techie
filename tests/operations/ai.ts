import { Client, StreamableHTTPClientTransport, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { Client as OldClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport as OldTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Auth } from '@/auth/auth';
import type { ReadProgram } from '@/auth/connected-ais';
import { answerAi } from '@/mcp/server';
import {
  answerConnection,
  answerProgram,
  askedConnection,
  describeServer,
  registerProgram,
  startConnection,
} from '@/operations/connections';
import { visitorIpHeader } from '@/rules/visitor-ip';
import type { Visitor } from './visitor';

const techie = 'https://techie.example';

/** The same addresses that `src/app` opens. Any other does not exist. */
export function open(auth: Auth, request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  switch (`${request.method} ${pathname}`) {
    case 'POST /mcp':
      return answerAi(auth, request, new Date());
    case 'GET /api/auth/oauth2/authorize':
      return startConnection(auth, request);
    case 'POST /api/auth/oauth2/token':
      return answerProgram(auth, 'token', request);
    case 'POST /api/auth/oauth2/revoke':
      return answerProgram(auth, 'revoke', request);
    case 'POST /api/auth/oauth2/register':
      return registerProgram(auth, request, new Date());
    case 'GET /api/auth/jwks':
    case 'GET /.well-known/oauth-authorization-server/api/auth':
    case 'GET /.well-known/oauth-protected-resource/mcp':
      return describeServer(auth, pathname);
    default:
      return Promise.resolve(new Response(null, { status: 404 }));
  }
}

/** The address where a pretend Claude describes itself. */
export const claude = 'https://claude.example/client.json';
const backToClaude = 'https://claude.example/callback';

/** Answers what a pretend Claude publishes, instead of asking the internet. */
export const readClaude: ReadProgram = async (address) => {
  if (String(address) !== claude) return new Response(null, { status: 404 });
  return Response.json({
    client_id: claude,
    client_name: 'Claude',
    redirect_uris: [backToClaude],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  });
};

type Kind = {
  /** `older` is a client with the first version of the SDK. By default, one of today. */
  protocol?: '2026-07-28' | 'older';
  /** Where it describes itself. Without it, it signs up. */
  describedAt?: string | undefined;
  /** Where it receives its access. */
  receivesAt?: string;
  ip?: string;
};

type Tokens = { access_token: string; refresh_token?: string; scope?: string };

/** The AI of someone: the official client, in a program that keeps what it is given. */
export class Ai {
  tokens: Tokens | undefined;
  program: { client_id: string } | undefined;
  /** What Techie has answered it, from the first. */
  readonly answers: { address: string; status: number; type: string | null }[] = [];
  private asksAt: URL | undefined;
  private verifier = '';

  readonly auth: Auth;
  readonly kind: Kind;

  constructor(auth: Auth, kind: Kind = { describedAt: claude }) {
    this.auth = auth;
    this.kind = kind;
  }

  private get receivesAt() {
    return this.kind.receivesAt ?? backToClaude;
  }

  /** Its requests, which reach Techie without a network. */
  fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    request.headers.set(visitorIpHeader, this.kind.ip ?? '203.0.113.7');
    const answer = await open(this.auth, request);
    this.answers.push({ address: request.url, status: answer.status, type: answer.headers.get('content-type') });
    return answer;
  };

  private get provider(): OAuthClientProvider {
    return {
      redirectUrl: this.receivesAt,
      ...(this.kind.describedAt && { clientMetadataUrl: this.kind.describedAt }),
      clientMetadata: {
        client_name: 'An AI that signs up',
        redirect_uris: [this.receivesAt],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
      state: () => 'its-state',
      clientInformation: () => this.program,
      saveClientInformation: (program) => void (this.program = program),
      tokens: () => this.tokens && { token_type: 'Bearer', ...this.tokens },
      saveTokens: (tokens) => void (this.tokens = tokens),
      redirectToAuthorization: (address) => void (this.asksAt = address),
      saveCodeVerifier: (verifier) => void (this.verifier = verifier),
      codeVerifier: () => this.verifier,
      invalidateCredentials: (which) => {
        if (which === 'all' || which === 'tokens') this.tokens = undefined;
        if (which === 'all' || which === 'client') this.program = undefined;
      },
    };
  }

  private transport() {
    const options = { authProvider: this.provider, fetch: this.fetch };
    const address = new URL(`${techie}/mcp`);
    return this.kind.protocol === 'older'
      ? new OldTransport(address, options as ConstructorParameters<typeof OldTransport>[1])
      : new StreamableHTTPClientTransport(address, options);
  }

  private async client() {
    const about = { name: 'an-ai', version: '1.0.0' };
    if (this.kind.protocol === 'older') {
      const client = new OldClient(about);
      await client.connect(this.transport() as OldTransport);
      return client;
    }
    const client = new Client(about, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
    await client.connect(this.transport() as StreamableHTTPClientTransport);
    return client;
  }

  async tools() {
    const client = await this.client();
    const { tools } = await client.listTools();
    await client.close();
    return tools;
  }

  /** Uses a tool, and reads what it answers. */
  async use(name: string, given: Record<string, unknown> = {}) {
    const client = await this.client();
    const answer = (await client.callTool({ name, arguments: given })) as { content: { text: string }[]; isError?: boolean };
    await client.close();
    const [{ text } = { text: '' }] = answer.content;
    return { failed: answer.isError === true, text, answer: json(text) };
  }

  /** It has no access, so it says where the person has to go. */
  async asks(): Promise<URL> {
    this.asksAt = undefined;
    try {
      await this.tools();
    } catch (error) {
      if (this.asksAt) return this.asksAt;
      throw error;
    }
    throw new Error('It already had access');
  }

  /** The person comes back with an answer. */
  async receives(back: URL): Promise<void> {
    if (back.searchParams.get('state') !== 'its-state') throw new Error('The answer is not for what it asked');
    const transport = this.transport();
    if (transport instanceof StreamableHTTPClientTransport) await transport.finishAuth(back.searchParams);
    else await transport.finishAuth(back.searchParams.get('code')!);
  }

  /** One call by hand, with an access. */
  call(access = this.tokens?.access_token, headers: Record<string, string> = {}): Promise<Response> {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const all = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers };
    return this.fetch(`${techie}/mcp`, { method: 'POST', body, headers: { ...all, ...(access && { authorization: `Bearer ${access}` }) } });
  }

  /** Renews its access by itself. */
  async renews(token = this.tokens?.refresh_token): Promise<{ status: number; error?: string }> {
    const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token ?? '', client_id: this.program!.client_id });
    const answer = await this.fetch(`${techie}/api/auth/oauth2/token`, { method: 'POST', body });
    const given = (await answer.json()) as Tokens & { error?: string };
    if (answer.ok) this.tokens = given;
    return { status: answer.status, ...(given.error && { error: given.error }) };
  }
}

function json(text: string) {
  try {
    // Whoever reads it knows what a tool answers.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return JSON.parse(text) as any;
  } catch {
    return null;
  }
}

/** A person opens the address that an AI gave them. Gives where they end up. */
export async function follow(person: Visitor, address: URL): Promise<URL> {
  const answer = await open(person.auth, new Request(address, { headers: person.headers }));
  return new URL(answer.headers.get('location')!, techie);
}

/** The question for a person who opens that address. */
export async function question(person: Visitor, address: URL) {
  const page = await follow(person, address);
  return { page, asked: await askedConnection(person.auth, person.headers, page.searchParams) };
}

/** A person answers the question of a page. Gives the address that takes them back to the AI. */
export async function answers(person: Visitor, page: URL, accept = true): Promise<URL> {
  const confirmed = (await person.person())!.id;
  const given = { query: page.searchParams, accept, confirmed, headers: person.headers, now: new Date() };
  const answered = await answerConnection(person.auth, given);
  if (answered.is !== 'answered') throw new Error('It was not asked');
  return new URL(answered.address);
}

/** A person with a session connects an AI, all the way. */
export async function connect(person: Visitor, ai: Ai): Promise<Ai> {
  await ai.receives(await answers(person, await follow(person, await ai.asks())));
  return ai;
}

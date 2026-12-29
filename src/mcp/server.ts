import { requireMcpAuth } from '@better-auth/mcp';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { Auth } from '@/auth/auth';
import { aiScope, mcpAddress } from '@/auth/connected-ais';
import { connectionOf } from '@/operations/connections';
import { addTools, instructions, type Asking } from './tools';

const requestSize = 256 * 1024;

/** Answers a call of a Connected AI. Without a connection that is alive, it says where to ask for one. */
export async function answerAi(auth: Auth, request: Request, now: Date): Promise<Response> {
  // A page of another site has no business here, even if it had an access.
  const origin = request.headers.get('origin');
  if (origin && origin !== auth.publicUrl) return new Response(null, { status: 403 });

  const guarded: (request: Request) => Promise<Response> = requireMcpAuth(
    // Its type does not take a `storeIdentifier` for each kind of value, but it does not use it.
    auth.better as unknown as Parameters<typeof requireMcpAuth>[0],
    async (accepted, { sub, azp, iat }) => {
      const access = { userId: String(sub), clientId: String(azp), givenAt: new Date((iat ?? 0) * 1000) };
      const connection = await connectionOf(auth, access, now);
      if (connection) return serve({ auth, ...connection, now }, accepted);
      // As if it had brought nothing, so that it asks the person again.
      const headers = new Headers(accepted.headers);
      headers.delete('authorization');
      return guarded(new Request(accepted.url, { method: 'POST', headers }));
    },
    { resource: mcpAddress(auth.publicUrl), requiredScopes: [aiScope] },
  );
  return guarded(request);
}

function serve(asking: Asking, request: Request): Promise<Response> {
  const handler = createMcpHandler(
    () => {
      const server = new McpServer(
        { name: 'techie', title: 'Techie', version: '1.0.0' },
        // The tools only change with a new version of Techie, so nobody has to wait for news.
        { instructions, capabilities: { tools: { listChanged: false } } },
      );
      addTools(server, asking);
      return server;
    },
    // No tool says anything before its result, so each answer is plain JSON. The SDK gives the older protocol the
    // same in a stream that ends there.
    { legacy: 'stateless', responseMode: 'auto', maxSubscriptions: 0, maxRequestBodySize: requestSize },
  );
  return handler.fetch(request);
}

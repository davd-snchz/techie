import { requireMcpAuth } from '@better-auth/mcp';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { appDatabase } from '@/database/app';
import { user } from '@/database/schema';
import { appAuth } from '@/lab/app-auth';
import { isConnected } from '@/lab/connections';
import { accessScope, lab, mcpAddress } from '@/lab/settings';

const server = createMcpHandler(
  ({ era, authInfo }) => {
    console.info('LAB /mcp:', era === 'legacy' ? 'older protocol' : '2026-07-28', authInfo?.clientId);
    const mcp = new McpServer({ name: 'techie-lab', version: '0.0.0' });
    mcp.registerTool(
      'who_am_i',
      {
        description: 'Says which Techie account this AI is connected to. Takes only an optional greeting.',
        inputSchema: z.object({ greeting: z.string().optional() }),
        annotations: { readOnlyHint: true },
      },
      async ({ greeting }) => {
        const [person] = await appDatabase()
          .select({ name: user.name })
          .from(user)
          .where(eq(user.id, String(authInfo?.extra?.userId)));
        const said = { publicName: person?.name, client: authInfo?.clientId, era, greeting };
        return { content: [{ type: 'text', text: JSON.stringify(said) }] };
      },
    );
    return mcp;
  },
  { responseMode: 'json', legacy: 'stateless' },
);

const guard = (request: Request): Promise<Response> =>
  requireMcpAuth(
    // Its type does not accept `verification.storeIdentifier`, although it works.
    appAuth() as unknown as Parameters<typeof requireMcpAuth>[0],
    async (accepted, claims) => {
      const userId = String(claims.sub);
      const clientId = String(claims.azp);
      if (!(await isConnected(appDatabase(), userId, clientId, claims.iat ?? 0))) {
        // The same 401 as without a token, so the client asks the person to connect again.
        const bare = new Headers(accepted.headers);
        bare.delete('authorization');
        return guard(new Request(accepted.url, { method: 'POST', headers: bare }));
      }
      return server.fetch(accepted, {
        authInfo: {
          token: '',
          clientId,
          scopes: String(claims.scope).split(' '),
          expiresAt: claims.exp,
          extra: { userId },
        },
      });
    },
    { resource: mcpAddress, requiredScopes: [accessScope] },
  )(request);

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(lab.publicUrl).origin) return new Response('Origin not allowed', { status: 403 });
  return guard(request);
}

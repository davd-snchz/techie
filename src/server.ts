import { lookup } from 'node:dns/promises';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { parseArgs } from 'node:util';
import { visitorIp, visitorIpHeader } from './rules/visitor-ip.ts';

/**
 * Serves the built app. It is `next start` with one thing more: it says which IP each visitor has, because
 * Next.js does not tell the app who is at the other end of a connection, and headers alone can be forged.
 */
Object.assign(process.env, { NODE_ENV: 'production' });
const { default: next } = await import('next');

const saidIn = process.env.VISITOR_IP_HEADER?.toLowerCase();
const trusted = (process.env.TRUSTED_PROXY ?? '').split(/[\s,]+/).filter(Boolean);
// A range written wrong stops it now, and not the first visit.
visitorIp({ from: '', said: undefined, proxies: trusted.filter(isAddress) });

const { hostname } = parseArgs({ options: { hostname: { type: 'string', default: 'localhost' } } }).values;
const port = Number(process.env.PORT ?? 3000);
const app = next({ dev: false, hostname, port });
await app.prepare();
const handle = app.getRequestHandler();

const server = createServer(async (request, response) => {
  const from = request.socket.remoteAddress ?? '';
  const said = saidIn && request.headers[saidIn];
  // Whatever the visitor wrote in this one is lost here.
  request.headers[visitorIpHeader] = visitorIp({ from, said: said || undefined, proxies: said ? await proxies() : [] });
  await handle(request, response);
});
server.listen(port, hostname, () => console.log(`Techie is ready at http://${hostname}:${port}`));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    // Whoever is being answered has a few seconds, less than Docker gives.
    setTimeout(() => process.exit(0), 5_000).unref();
    server.close(() => void app.close().finally(() => process.exit(0)));
    server.closeIdleConnections();
  });
}

let known: Promise<string[]> | undefined;

/** The addresses of the proxies. A name is asked for again now and then: a container that restarts may change its own. */
function proxies(): Promise<string[]> {
  if (!known) {
    known = Promise.all(trusted.map(addressesOf)).then((found) => found.flat());
    setTimeout(() => (known = undefined), 5_000).unref();
  }
  return known;
}

function isAddress(proxy: string): boolean {
  return isIP(proxy.split('/')[0]!) > 0;
}

async function addressesOf(proxy: string): Promise<string[]> {
  if (isAddress(proxy)) return [proxy];
  try {
    return (await lookup(proxy, { all: true })).map(({ address }) => address);
  } catch {
    // It is not running, so nobody comes through it.
    return [];
  }
}

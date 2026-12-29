import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';

/** The address, of this same computer, that the app under test trusts as its proxy. */
export const knownProxy = '127.0.0.2';

/**
 * For `test.use`: the browsers of a file have an IP of their own. The others share one, and with it the 20 codes
 * that an IP can ask for, because the clock is stopped and the hour never ends.
 */
export const visitorAt = (ip: string) => ({ extraHTTPHeaders: { 'x-test-visitor': ip } });

/** Something in front of Techie that connects from an address, and says in the header that a visitor has an IP. */
export async function startProxy(from: string, saying: () => string) {
  const port = Number(process.env.BROWSER_TEST_PORT);
  const server = createServer((asked, answer) => {
    const headers = { ...asked.headers, 'x-test-visitor': saying() };
    const passed = request({ host: '127.0.0.1', port, localAddress: from, method: asked.method, path: asked.url, headers }, (given) => {
      answer.writeHead(given.statusCode!, given.headers);
      given.pipe(answer);
    });
    passed.on('error', () => answer.destroy());
    asked.pipe(passed);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

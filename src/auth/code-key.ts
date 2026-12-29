import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';

type Codes = { browser: string; forNobody: boolean };

/**
 * Runs something of Better Auth on the codes of one browser.
 *
 * Better Auth keeps one code per address. If that were all, anyone could ask for a code for the address
 * of another person, and so cancel theirs, or fail three times and use theirs up. Here a code belongs to an
 * address and to the browser that asked for it, and nobody can touch the code of another browser.
 *
 * A code `forNobody` is not going to be sent. It can be tried like any other, and none is ever right.
 *
 * Each `Auth` has its own, instead of one for this file: Next.js loads the file once for the pages and again
 * for the proxy and the routes, but they all share the `Auth` of the app.
 */
export function codesByBrowser() {
  const codes = new AsyncLocalStorage<Codes>();

  function current(): Codes {
    const store = codes.getStore();
    if (!store) throw new Error('A code always belongs to a browser: use `withCodesOf`');
    return store;
  }

  return {
    withCodesOf<Result>(browser: string, run: () => Promise<Result>, { forNobody = false } = {}): Promise<Result> {
      return codes.run({ browser, forNobody }, run);
    },
    codeKey: (): string => current().browser,
    /** What Better Auth keeps instead of six digits if the code is for nobody. Otherwise it makes them itself. */
    codeOfNobody: (): string | undefined => (current().forNobody ? randomBytes(32).toString('base64url') : undefined),
  };
}

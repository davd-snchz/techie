import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Runs something of Better Auth on the codes of one browser.
 *
 * Better Auth keeps one code per address. If that were all, anyone could ask for a code for the address
 * of another person, and so cancel theirs, or fail three times and use theirs up. Here a code belongs to an
 * address and to the browser that asked for it, and nobody can touch the code of another browser.
 *
 * Each `Auth` has its own, instead of one for this file: Next.js loads the file once for the pages and again
 * for the proxy and the routes, but they all share the `Auth` of the app.
 */
export function codesByBrowser() {
  const browser = new AsyncLocalStorage<string>();
  return {
    withCodesOf: <Result>(browserId: string, run: () => Promise<Result>): Promise<Result> => browser.run(browserId, run),
    codeKey(): string {
      const id = browser.getStore();
      if (!id) throw new Error('A code always belongs to a browser: use `withCodesOf`');
      return id;
    },
  };
}

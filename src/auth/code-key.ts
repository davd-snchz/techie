import { AsyncLocalStorage } from 'node:async_hooks';

const browser = new AsyncLocalStorage<string>();

/**
 * Runs something of Better Auth on the codes of one browser.
 *
 * Better Auth keeps one code per address. If that were all, anyone could ask for a code for the address
 * of another person, and so cancel theirs, or fail three times and use theirs up. Here a code belongs to an
 * address and to the browser that asked for it, and nobody can touch the code of another browser.
 */
export function withCodesOf<Result>(browserId: string, run: () => Promise<Result>): Promise<Result> {
  return browser.run(browserId, run);
}

export function codeKey(): string {
  const id = browser.getStore();
  if (!id) throw new Error('A code always belongs to a browser: use `withCodesOf`');
  return id;
}

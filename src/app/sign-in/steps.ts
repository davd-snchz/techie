import { returnPath, signInPath } from '@/rules/return-path';

const paths = { email: signInPath, code: `${signInPath}/code`, name: `${signInPath}/name` };

/** Where the link of each email with a code leads. */
export const linkPath = `${signInPath}/link`;

/** The address of a step of signing in, which remembers where the person was going. `also` goes with it. */
export function step(name: keyof typeof paths, next: unknown, also: Record<string, string> = {}): string {
  const path = returnPath(next);
  const query = new URLSearchParams({ ...(path !== '/' && { next: path }), ...also }).toString();
  return query ? `${paths[name]}?${query}` : paths[name];
}

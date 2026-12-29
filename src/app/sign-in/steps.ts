import { returnPath, signInPath } from '@/rules/return-path';

const paths = { email: signInPath, code: `${signInPath}/code`, name: `${signInPath}/name` };

/** Where the link of each email with a code leads. */
export const linkPath = `${signInPath}/link`;

/** The address of a step of signing in, which remembers where the person was going. */
export function step(name: keyof typeof paths, next: unknown): string {
  const path = returnPath(next);
  return path === '/' ? paths[name] : `${paths[name]}?${new URLSearchParams({ next: path })}`;
}

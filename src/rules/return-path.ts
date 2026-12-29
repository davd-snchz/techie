export const signInPath = '/sign-in';

/** Where a person goes after signing in: the address they had asked for if it is one of Techie, or the front page. */
export function returnPath(asked: unknown): string {
  // A browser reads `\` as `/` and skips tabs and new lines, so `/\t/other.example` would leave Techie.
  if (typeof asked !== 'string' || !/^\/(?!\/)[^\\\p{Cc}]*$/u.test(asked)) return '/';

  const { pathname, search } = new URL(asked, 'http://techie.invalid');
  if (pathname.startsWith('//')) return '/';
  if (pathname === signInPath || pathname.startsWith(`${signInPath}/`)) return '/';
  return pathname + search;
}

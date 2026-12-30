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

const ticketPart = 'ticket';

/** An address of Techie that, on the way through signing in, also carries what was pressed: see `asked-upvote.ts`. */
export function withTicket(place: string, ticket: string): string {
  const { pathname, searchParams } = new URL(takeTicket(place).place, 'http://techie.invalid');
  searchParams.set(ticketPart, ticket);
  return `${pathname}?${searchParams}`;
}

/** The other way round: the address where the person was, and the ticket if there is one. */
export function takeTicket(next: unknown): { place: string; ticket: string | null } {
  const path = returnPath(next);
  const { pathname, searchParams } = new URL(path, 'http://techie.invalid');
  const ticket = searchParams.get(ticketPart);
  // Without one it stays letter by letter: the address where an AI is connected is signed.
  if (ticket === null) return { place: path, ticket };
  searchParams.delete(ticketPart);
  return { place: searchParams.size > 0 ? `${pathname}?${searchParams}` : pathname, ticket };
}

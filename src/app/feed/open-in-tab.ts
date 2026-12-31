/** Which Post was open in a list, and whether whoever was in it had an account. */
type Kept = { address: string; hasAccount: boolean; open: string | null };

const key = 'feed-open';

/**
 * Remembers it for this tab only. Unlike what the page itself remembers, it lasts through signing in, also with
 * Google, which leaves Techie and comes back.
 */
export function keepOpen(kept: Kept): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(kept));
  } catch {
    // Without storage, the list only starts with nothing open.
  }
}

/** What was open in the list with that address, if this tab was in it. */
export function keptOpen(address: string): Kept | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Kept | null;
    return kept?.address === address ? kept : null;
  } catch {
    return null;
  }
}

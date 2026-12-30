import type { Order } from './feed-search';

/** Where a Post is in either order of the Feed. */
export type Place = { id: string; publishedAt: Date; upvotes: number };

/** What someone already has of the Feed: up to a place, and besides those the ones with these ids. */
export type Had = { after?: Place | undefined; had: string[] };

/** Each one is work for the database, and anyone can ask for them. Nobody presses "Show more" 50 times. */
export const mostIds = 1000;

/**
 * What tells the next Posts from the ones that someone has, in the order in which they came. The newest never
 * change their place, so the last one is enough. By Upvotes one can rise over the last one or fall under it
 * meanwhile, and only saying which ones they have leaves none out and repeats none.
 */
export function alreadyHad(order: Order, posts: readonly Place[]): Had {
  const from = order === 'newest' ? posts.length : Math.max(0, posts.length - mostIds);
  const last = posts[from - 1];
  return {
    after: last && { id: last.id, publishedAt: last.publishedAt, upvotes: last.upvotes },
    had: posts.slice(from).map(({ id }) => id),
  };
}

/** Reads it from a browser. A place that is not right is the beginning. */
export function readHad(given: unknown): Had {
  const { after, had } = (given ?? {}) as Partial<Record<keyof Had, unknown>>;
  return {
    after: isPlace(after) ? { id: after.id, publishedAt: after.publishedAt, upvotes: after.upvotes } : undefined,
    had: Array.isArray(had) ? had.slice(-mostIds).filter(isId) : [],
  };
}

const isId = (given: unknown): given is string => typeof given === 'string' && /^[\w-]{1,64}$/.test(given);

function isPlace(given: unknown): given is Place {
  const { id, publishedAt, upvotes } = (given ?? {}) as Partial<Record<keyof Place, unknown>>;
  const isMoment = publishedAt instanceof Date && !Number.isNaN(publishedAt.getTime());
  return isId(id) && isMoment && Number.isInteger(upvotes) && Math.abs(Number(upvotes)) < 2 ** 31;
}

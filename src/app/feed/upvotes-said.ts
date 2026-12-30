import { useSyncExternalStore } from 'react';
import type { Upvotes } from '@/operations/upvotes';

/** A Post as it arrived, with the Upvotes that it had then. */
type Known = Upvotes & { id: string };

/**
 * What the server said last on giving an Upvote or taking it back, only in this browser and until the page is loaded
 * again. The Feed is not drawn again, because the list would move, and so on going Back to it Next.js draws what it
 * had, from before the Upvote. A Post that arrives later already has it, and knows more.
 */
const said = new Map<string, Upvotes & { order: number }>();
const arrived = new WeakMap<Known, number>();
const listeners = new Set<() => void>();
let order = 0;

/** The Upvotes of a Post by the last that is known of them. */
export const useUpvotesOf = (post: Known): Upvotes =>
  useSyncExternalStore(
    subscribe,
    () => lastOf(post),
    () => post,
  );

export function keepSaid(id: string, { upvotes, upvoted }: Upvotes) {
  said.set(id, { upvotes, upvoted, order: ++order });
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function lastOf(post: Known): Upvotes {
  if (!arrived.has(post)) arrived.set(post, ++order);
  const last = said.get(post.id);
  return last && last.order > arrived.get(post)! ? last : post;
}

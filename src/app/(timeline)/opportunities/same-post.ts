import type { Post } from '@/operations/feed';

/** A Post that already has the link of what someone is going to publish. */
export type SamePost = Pick<Post, 'id' | 'title' | 'mine' | 'upvotes' | 'upvoted'>;

/** Only what is said of it. */
export const samePost = ({ id, title, mine, upvotes, upvoted }: Post): SamePost => ({ id, title, mine, upvotes, upvoted });

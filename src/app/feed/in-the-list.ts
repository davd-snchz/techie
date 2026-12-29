import type { FeedPage } from '@/operations/feed';

/** More than what fits in the five lines that a phone shows. The page of the Post has it all. */
const cutAt = 400;

/** Only what the list says travels to the browser. */
export const inTheList = ({ posts, more }: FeedPage): FeedPage => ({
  posts: posts.map((post) => ({ ...post, description: post.description && Array.from(post.description).slice(0, cutAt).join('') })),
  more,
});

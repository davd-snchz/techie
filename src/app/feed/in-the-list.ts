import type { FeedPage } from '@/operations/feed';

/** More than what fits in the five lines that an open Post shows on a wide screen. Its page has it all. */
const cutAt = 800;

/** Only what the list says travels to the browser. */
export const inTheList = ({ posts, more }: FeedPage): FeedPage => ({
  posts: posts.map((post) => ({ ...post, description: post.description && Array.from(post.description).slice(0, cutAt).join('') })),
  more,
});

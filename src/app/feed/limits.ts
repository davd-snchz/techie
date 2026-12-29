import type { FeedLimits } from '@/operations/feed';

/** The limits of the Feed, which can be changed without a new version: see `production/.env.example`. */
export function feedLimits(): FeedLimits {
  const given = process.env.POSTS_PER_DAY;
  if (!given) return { postsPerDay: 10 };
  if (!/^[1-9]\d{0,8}$/.test(given)) throw new Error('POSTS_PER_DAY must be a whole number from 1');
  return { postsPerDay: Number(given) };
}

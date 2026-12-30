import { categories, modes, type Category, type Mode } from './opportunity';
import { plain } from './search';

/** The modes that someone looks for. What is both in person and online is in each of them. */
export const searchModes = modes.filter((mode) => mode !== 'both');
export type SearchMode = Exclude<Mode, 'both'>;

export const orders = ['newest', 'most-voted'] as const;
export type Order = (typeof orders)[number];

/** What someone looks for in the Feed, and in which order. With nothing but the order, it is the whole Feed. */
export type FeedSearch = {
  order: Order;
  text: string;
  category: Category | null;
  mode: SearchMode | null;
};

export const wholeFeed: FeedSearch = { order: 'newest', text: '', category: null, mode: null };

export const searchLength = 100;
/** Each word is work for the database, and anyone can ask for them. */
const mostWords = 8;

/** Reads it from an address or from a browser, where anyone writes anything. What is not right is not there. */
export function readFeedSearch({ order, text, category, mode }: { [Part in keyof FeedSearch]?: unknown }): FeedSearch {
  const written = typeof text === 'string' ? text.trim().replace(/\s+/g, ' ').slice(0, searchLength).trim() : '';
  return {
    order: orders.find((one) => one === order) ?? 'newest',
    text: wordsIn(written).length > 0 ? written : '',
    category: categories.find((one) => one === category) ?? null,
    mode: searchModes.find((one) => one === mode) ?? null,
  };
}

/** The other way round: where the Feed is with this search, or a page over it that has to come back to it. */
export function addressOfFeed(search: FeedSearch, path = '/feed'): string {
  const asked = new URLSearchParams();
  if (search.order !== 'newest') asked.set('order', search.order);
  for (const part of ['text', 'category', 'mode'] as const) if (search[part]) asked.set(part, search[part]);
  return asked.size > 0 ? `${path}?${asked}` : path;
}

/** An address of the Feed that also says what has just been done to a Post. */
export const afterDoing = (address: string, done: 'added' | 'reported', postId: string): string =>
  `${address}${address.includes('?') ? '&' : '?'}${done}=${postId}`;

/** The whole Feed in the same order. */
export const cleared = ({ order }: FeedSearch): FeedSearch => ({ ...wholeFeed, order });

/** Whether there is a search, and not only an order. */
export const looksForSomething = ({ text, category, mode }: FeedSearch) => !!(text || category || mode);

/** The words of a search. A Post has to have, for each of them, one that begins like it, or that letter alone. */
export function wordsIn(text: string): string[] {
  const words = [...new Set(plain(text).split(/[^\p{L}\p{N}]+/u))].filter(Boolean);
  const saysMore = (word: string) => word.length === 1 || !words.some((other) => other !== word && other.startsWith(word));
  return words.filter(saysMore).slice(0, mostWords);
}

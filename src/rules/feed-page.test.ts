import { describe, expect, test } from 'vitest';
import { alreadyHad, joinPages, mostIds, readHad } from './feed-page';

const posts = Array.from({ length: mostIds + 5 }, (_, index) => ({
  id: `post-${index}`,
  publishedAt: new Date(Date.UTC(2027, 2, 6, 0, 0, index)),
  upvotes: 5,
}));
const place = (index: number) => posts[index]!;

describe('what tells the next Posts from the ones that someone has', () => {
  test('with the newest first, the last one is enough', () => {
    expect(alreadyHad('newest', posts.slice(0, 40))).toEqual({ after: place(39), had: [] });
    expect(alreadyHad('newest', [])).toEqual({ after: undefined, had: [] });
  });

  test('by Upvotes, whose order changes, it is each one, and from a place on only when they are too many', () => {
    expect(alreadyHad('most-voted', posts.slice(0, 40))).toEqual({ after: undefined, had: posts.slice(0, 40).map(({ id }) => id) });
    const many = alreadyHad('most-voted', posts);
    expect(many.after).toEqual(place(4));
    expect(many.had).toHaveLength(mostIds);
    expect(many.had[0]).toBe('post-5');
  });

  test('nothing else of a Post is said', () => {
    expect(alreadyHad('newest', [{ ...place(0), title: 'Something' } as (typeof posts)[0]]).after).toEqual(place(0));
  });
});

describe('reading it from a browser, where anyone writes anything', () => {
  test('what is right stays the same', () => {
    for (const order of ['newest', 'most-voted'] as const) expect(readHad(alreadyHad(order, posts))).toEqual(alreadyHad(order, posts));
  });

  test.each([
    [undefined],
    [null],
    [7],
    [{ after: 'post-1', had: 'post-1' }],
    [{ after: { ...place(0), publishedAt: new Date(Number.NaN) } }],
    [{ after: { ...place(0), publishedAt: '2027-03-06' } }],
    [{ after: { ...place(0), upvotes: 1.5 } }],
    [{ after: { ...place(0), upvotes: 2 ** 40 } }],
    [{ after: { ...place(0), upvotes: undefined } }],
    [{ after: { ...place(0), id: 'a\0' } }],
    [{ had: [7, null, {}, 'a\0', 'a'.repeat(65)] }],
  ])('what is not right is as if it was not there: %j', (given) => {
    expect(readHad(given)).toEqual({ after: undefined, had: [] });
  });

  test('there are only so many', () => {
    expect(readHad({ had: Array(5000).fill('one') }).had).toHaveLength(mostIds);
  });
});

describe('joining what someone had of the Feed to its first page as it is now', () => {
  const list = (words: string, more = true) => ({ posts: words.split(' ').map((word) => ({ id: word[0]!, words: word })), more });
  const wordsOf = (joined: ReturnType<typeof list> | null) => joined && { posts: joined.posts.map(({ words }) => words).join(' '), more: joined.more };

  test('with the newest first, the first page is the new one and the rest goes on after it', () => {
    expect(wordsOf(joinPages('newest', list('n a2 b'), list('a b c d', false)))).toEqual({ posts: 'n a2 b c d', more: false });
    // One of the first page was deleted, so one that came after it is now in it.
    expect(wordsOf(joinPages('newest', list('a c'), list('a b c d')))).toEqual({ posts: 'a c d', more: true });
  });

  test('with the newest first, there is nothing to join if the first page is the whole Feed or they have nothing in common', () => {
    expect(joinPages('newest', list('a b', false), list('a b c'))).toBeNull();
    expect(joinPages('newest', list('x y'), list('a b c'))).toBeNull();
    expect(joinPages('newest', { posts: [], more: false }, list('a b c'))).toBeNull();
  });

  test('by Upvotes the list does not move: each one is as it is now, and what is new only says that there are more', () => {
    expect(wordsOf(joinPages('most-voted', list('b2 a2'), list('a b c', false)))).toEqual({ posts: 'a2 b2 c', more: false });
    expect(wordsOf(joinPages('most-voted', list('n a2'), list('a b c', false)))).toEqual({ posts: 'a2 b c', more: true });
    expect(wordsOf(joinPages('most-voted', list('a b', false), list('a b c')))).toEqual({ posts: 'a b c', more: true });
  });
});

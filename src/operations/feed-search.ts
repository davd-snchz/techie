import { and, sql, type SQL } from 'drizzle-orm';
import { post } from '@/database/schema';
import { wordsIn, type FeedSearch } from '@/rules/feed-search';

/** What a Post has to say to be in a search, asked as `searchable` keeps it. Nothing for the whole Feed. */
export function lookingFor({ text, category, mode }: FeedSearch): SQL | undefined {
  // Only letters and numbers are left in them, so none can say anything else to Postgres. Almost every Post has a
  // word that begins with a given letter, and reading them all is what takes the longest.
  const words = wordsIn(text).map((word) => (word.length === 1 ? `'${word}'` : `'${word}':*`));
  return and(
    words.length > 0 ? sql`${post.searchable} @@ to_tsquery('simple', ${words.join(' & ')})` : undefined,
    category ? sql`${post.searchable} @@ ${`'#${category}'`}::tsquery` : undefined,
    mode ? sql`${post.searchable} @@ ${`'@${mode}' | '@both'`}::tsquery` : undefined,
  );
}

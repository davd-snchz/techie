import { readFeedSearch } from '@/rules/feed-search';
import { FeedView } from './feed-view';

export default async function FeedPage({ searchParams }: PageProps<'/feed'>) {
  const asked = await searchParams;
  return <FeedView published={asked.published} added={asked.added} reported={asked.reported} upvoted={asked.upvoted} search={readFeedSearch(asked)} />;
}

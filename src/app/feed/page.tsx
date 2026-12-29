import { readFeedSearch } from '@/rules/feed-search';
import { FeedView } from './feed-view';

export default async function FeedPage({ searchParams }: PageProps<'/feed'>) {
  const asked = await searchParams;
  return <FeedView published={asked.published} search={readFeedSearch(asked)} />;
}

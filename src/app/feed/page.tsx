import { FeedView } from './feed-view';

export default async function FeedPage({ searchParams }: PageProps<'/feed'>) {
  return <FeedView published={(await searchParams).published} />;
}

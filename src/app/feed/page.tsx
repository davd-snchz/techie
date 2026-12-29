import { FeedView } from './feed-view';

export default async function FeedPage({ searchParams }: PageProps<'/feed'>) {
  const { published, added } = await searchParams;
  return <FeedView published={published} added={added} />;
}

import { addressOfFeed, readFeedSearch } from '@/rules/feed-search';
import { FeedView } from '../../feed-view';
import { postReported, ReportLayer } from '../layer';

/** Reporting a Post from the Feed, or from what a search found in it. */
export default async function ReportFromFeedPage({ params, searchParams }: PageProps<'/feed/report/[id]'>) {
  const reported = await postReported((await params).id);
  const search = readFeedSearch(await searchParams);
  return (
    <>
      <FeedView search={search} under={reported.post.id} />
      <ReportLayer {...reported} under={addressOfFeed(search)} />
    </>
  );
}

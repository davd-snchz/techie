import { postReported, ReportLayer } from '../../report/layer';
import { PostView } from '../post-view';

/** Reporting a Post from its own page. */
export default async function ReportPostPage({ params }: PageProps<'/feed/[id]/report'>) {
  const reported = await postReported((await params).id);
  return (
    <>
      <PostView post={reported.post} />
      <ReportLayer {...reported} under={`/feed/${reported.post.id}`} />
    </>
  );
}

import { opportunityAt } from '../../../(timeline)/opportunities/[id]/opportunity';
import { FeedView } from '../../feed-view';
import { PublishPreview } from '../preview';

/** The preview of one that was chosen from the Feed. */
export default async function PublishChosenPage({ params }: PageProps<'/feed/publish/[id]'>) {
  const own = await opportunityAt(params);
  return (
    <>
      <FeedView />
      <PublishPreview {...own} under="/feed" />
    </>
  );
}

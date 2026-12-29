import { FeedView } from '../../feed-view';
import { postToAdd } from '../post-to-add';
import { AddPreview } from '../preview';

/** The preview of one that is added from the Feed. */
export default async function AddFromFeedPage({ params }: PageProps<'/feed/add/[id]'>) {
  const { person, post } = await postToAdd((await params).id);
  return (
    <>
      <FeedView adding />
      <AddPreview person={person} post={post} from="feed" />
    </>
  );
}

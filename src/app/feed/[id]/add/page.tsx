import { AddPreview } from '../../add/preview';
import { postToAdd } from '../../add/post-to-add';
import { PostView } from '../post-view';

/** The preview of one that is added from its own page. */
export default async function AddPostPage({ params }: PageProps<'/feed/[id]/add'>) {
  const { person, post } = await postToAdd((await params).id);
  return (
    <>
      <PostView post={post} />
      <AddPreview person={person} post={post} under={`/feed/${post.id}`} doneAt={`/feed/${post.id}?added`} />
    </>
  );
}

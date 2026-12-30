import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { ownCopies } from '../own-copies';
import { WholePost } from './whole-post';

/** The page of a Post, also under the form that adds or edits it. `added` says that the person has just done so. */
export async function PostView({ post, added = false }: { post: Post; added?: boolean }) {
  const person = await currentPerson();
  const copy = (await ownCopies())[post.id];
  return (
    <Shell at="feed">
      <WholePost post={post} now={now()} timeZone={person?.timeZone ?? null} copy={copy} added={added} />
    </Shell>
  );
}

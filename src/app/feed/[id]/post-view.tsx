import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { WholePost } from './whole-post';

/** The page of a Post, also under the form that edits it. */
export async function PostView({ post }: { post: Post }) {
  const person = await currentPerson();
  return (
    <Shell at="feed">
      <WholePost post={post} now={now()} timeZone={person?.timeZone ?? null} />
    </Shell>
  );
}

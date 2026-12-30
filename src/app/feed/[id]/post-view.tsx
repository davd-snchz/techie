import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { ownReports } from '../report/own-reports';
import { WholePost } from './whole-post';

/** The page of a Post, also under the form that edits or reports it. `justReported` says that the person has just done that. */
export async function PostView({ post, justReported = false }: { post: Post; justReported?: boolean }) {
  const person = await currentPerson();
  const reported = (await ownReports()).includes(post.id);
  return (
    <Shell at="feed">
      <WholePost post={post} now={now()} timeZone={person?.timeZone ?? null} reported={reported} justReported={justReported} />
    </Shell>
  );
}

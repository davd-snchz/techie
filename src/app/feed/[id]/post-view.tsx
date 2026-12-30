import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { amBlocked } from '../own-block';
import { ownCopies } from '../own-copies';
import { ownReports } from '../report/own-reports';
import { WholePost } from './whole-post';

type Props = {
  post: Post;
  /** Whether the person has just added it, or reported it. */
  added?: boolean;
  justReported?: boolean;
  /** Whether they have just signed in to upvote it and could not. */
  upvoteRefused?: boolean;
};

/** The page of a Post, also under the form that adds, edits or reports it. */
export async function PostView({ post, added = false, justReported = false, upvoteRefused = false }: Props) {
  const person = await currentPerson();
  const copy = (await ownCopies())[post.id];
  const reported = (await ownReports()).includes(post.id);
  return (
    <Shell at="feed">
      <WholePost
        post={post}
        now={now()}
        timeZone={person?.timeZone ?? null}
        blocked={await amBlocked()}
        copy={copy}
        added={added}
        reported={reported}
        justReported={justReported}
        upvoteRefused={upvoteRefused}
      />
    </Shell>
  );
}

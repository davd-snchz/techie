import { redirect } from 'next/navigation';
import { now } from '@/clock';
import { isAhead } from '@/rules/post';
import { personOrSignIn } from '../../person';
import { postAt } from '../[id]/post-at';
import { ownCopies } from '../own-copies';

/**
 * Who is going to add a Post, and the Post. If it cannot be added, perhaps because whoever has just signed in already
 * had it, it leads to its page, which says how things stand.
 */
export async function postToAdd(id: string) {
  const person = await personOrSignIn();
  const post = await postAt(id);
  if (!post || post.mine || (await ownCopies())[post.id] || !isAhead(post, now(), person.timeZone)) redirect(`/feed/${encodeURIComponent(id)}`);
  return { person, post };
}

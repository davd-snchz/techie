import { addressOfFeed, readFeedSearch } from '@/rules/feed-search';
import { FeedView } from '../../feed-view';
import { postToAdd } from '../post-to-add';
import { AddPreview } from '../preview';

/** The preview of one that is added from the Feed, or from what a search finds in it. */
export default async function AddFromFeedPage({ params, searchParams }: PageProps<'/feed/add/[id]'>) {
  const { person, post } = await postToAdd((await params).id);
  const search = readFeedSearch(await searchParams);
  const under = addressOfFeed(search);
  return (
    <>
      <FeedView search={search} under={post.id} />
      <AddPreview person={person} post={post} under={under} doneAt={`${under}${under.includes('?') ? '&' : '?'}added=${post.id}`} />
    </>
  );
}

import { useTranslations } from 'next-intl';
import { notFound, redirect } from 'next/navigation';
import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { OpportunityForm } from '../../../(timeline)/opportunities/opportunity-form';
import { DateZones } from '../../../(timeline)/opportunities/zones';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { editPost } from '../../actions';
import { postAt } from '../post-at';
import { PostView } from '../post-view';

/** The form of a Post, for its author. Anyone else is led to the Post, which they can only read. */
export default async function EditPostPage({ params }: PageProps<'/feed/[id]/edit'>) {
  const person = await personOrSignIn();
  const post = await postAt((await params).id);
  if (!post) notFound();
  if (!post.mine) redirect(`/feed/${post.id}`);
  return (
    <>
      <PostView post={post} />
      <EditPost post={post} now={now()} timeZone={person.timeZone} />
    </>
  );
}

function EditPost({ post, now, timeZone }: { post: Post; now: Date; timeZone: string }) {
  const t = useTranslations('Post');
  return (
    <Layer title={t('editTitle')} under={`/feed/${post.id}`} wide>
      <OpportunityForm
        save={editPost.bind(null, post.id)}
        filledWith={post}
        now={now}
        timeZone={timeZone}
        to="save"
        timeZones={<DateZones timeZone={timeZone} dates={post} />}
        intro={t('onlyThePost')}
      />
    </Layer>
  );
}

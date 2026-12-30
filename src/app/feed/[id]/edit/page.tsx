import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { now } from '@/clock';
import type { Post } from '@/operations/feed';
import { OpportunityForm } from '../../../(timeline)/opportunities/opportunity-form';
import { DateZones } from '../../../(timeline)/opportunities/zones';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { editPost } from '../../actions';
import { amBlocked } from '../../own-block';
import { postAt } from '../post-at';
import { PostView } from '../post-view';

/** The form of a Post, for its author. Anyone else is led to the Post, which they can only read. */
export default async function EditPostPage({ params }: PageProps<'/feed/[id]/edit'>) {
  const person = await personOrSignIn();
  const { id } = await params;
  const post = await postAt(id);
  // Its page also says that it does not exist, or that it is hidden.
  if (!post?.mine) redirect(`/feed/${encodeURIComponent(id)}`);
  return (
    <>
      <PostView post={post} />
      {(await amBlocked()) ? <NoEditing id={post.id} /> : <EditPost post={post} now={now()} timeZone={person.timeZone} />}
    </>
  );
}

function NoEditing({ id }: { id: string }) {
  const t = useTranslations();
  return (
    <Layer title={t('Post.editTitle')} under={`/feed/${id}`}>
      <p>{t('OpportunityForm.blocked')}</p>
    </Layer>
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

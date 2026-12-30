import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { appDatabase } from '@/database/app';
import type { Post } from '@/operations/feed';
import { postToReport } from '@/operations/reports';
import { afterDoing } from '@/rules/feed-search';
import { personOrSignIn } from '../../person';
import { Layer } from '../../ui/layer';
import { postAt } from '../[id]/post-at';
import { ReportForm } from './form';

/**
 * The Post that a person is going to report. If they are blocked the layer
 * says so. If they cannot for another reason, perhaps because whoever has just signed in had already
 * done it, it leads to its page, which says how things stand.
 */
export async function postReported(id: string) {
  const person = await personOrSignIn();
  // First which version it is, so that it is never one that they have not seen.
  const stands = await postToReport(appDatabase(), person, id);
  const post = await postAt(id);
  if (post && stands.is === 'blocked') return { post, seenEdits: null };
  if (!post || stands.is !== 'reportable') redirect(`/feed/${encodeURIComponent(id)}`);
  return { post, seenEdits: stands.seenEdits };
}

/** Where the reason is chosen, over the view from which the Post is reported. */
export function ReportLayer({ post, seenEdits, under }: { post: Post; seenEdits: number | null; under: string }) {
  const t = useTranslations('Report');
  const done = afterDoing(under, 'reported', post.id);
  return (
    <Layer title={t('title')} under={under}>
      {seenEdits === null ? <p>{t('blocked')}</p> : <ReportForm id={post.id} seenEdits={seenEdits} under={under} done={done} />}
    </Layer>
  );
}

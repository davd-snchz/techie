import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { comparableLink } from '@/rules/possible-duplicate';
import { UpvoteButton, UpvoteProblem, useUpvote } from '../../feed/upvote';
import type { FieldWarning } from '../../ui/field';
import { Icon } from '../../ui/icons';
import type { SamePost } from './same-post';
import styles from './use-same-post.module.css';

export type SamePostSearch = {
  /** The one of the link that the form has at the start. */
  start: SamePost | null;
  find: (link: string) => Promise<SamePost | null>;
};

const pause = 400;

/** Looks for another Post with the link that is written, once the person stops writing. */
export function useSamePost(link: string | null | undefined, startLink: string | null | undefined, search: SamePostSearch | undefined): SamePost | null {
  const written = comparableLink(link);
  const [known, setKnown] = useState({ link: comparableLink(startLink), post: search?.start ?? null });
  const find = search?.find;

  useEffect(() => {
    if (!find || !written || written === known.link) return;
    let isLast = true;
    const waiting = setTimeout(async () => {
      try {
        const post = await find(link!);
        if (isLast) setKnown({ link: written, post });
      } catch {
        // It only warns: without an answer, the person can publish all the same.
      }
    }, pause);
    return () => {
      isLast = false;
      clearTimeout(waiting);
    };
  }, [find, link, written, known.link]);

  return known.link === written ? known.post : null;
}

/** Said under the link, with the other Post. */
export function useSamePostWarning(post: SamePost | null): FieldWarning[] {
  const t = useTranslations('OpportunityForm.warnings');
  return post ? [{ words: t('same-post'), help: <OtherPost key={post.id} post={post} /> }] : [];
}

/** The way to it, and its Upvote. Whoever has this form open has an account, and it was not blocked. */
function OtherPost({ post }: { post: SamePost }) {
  const t = useTranslations('OpportunityForm.warnings');
  const id = useId();
  const upvote = useUpvote(post, usePathname());
  return (
    <>
      <div className={styles.post}>
        {/* In another tab, because leaving the form would lose what is written in it. */}
        <a href={`/feed/${post.id}`} target="_blank" aria-label={t('seePostApart', { title: post.title })}>
          <span id={id}>{post.title}</span>
          <Icon name="open" />
        </a>
        {/* The warnings are read out when they change, and a number that the person changes is not one of them. */}
        <div aria-live="off">
          <UpvoteButton post={post} upvote={upvote} hasAccount blocked={false} flat inForm describedBy={id} />
        </div>
      </div>
      <UpvoteProblem upvote={upvote} />
    </>
  );
}

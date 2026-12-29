import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { comparableLink } from '@/rules/possible-duplicate';
import type { FieldWarning } from '../../ui/field';
import { Icon } from '../../ui/icons';

/** A Post that already has the link of what someone is going to publish. */
export type SamePost = { id: string; title: string };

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

/** Said under the link, with the way to the other Post. */
export function useSamePostWarning(post: SamePost | null): FieldWarning[] {
  const t = useTranslations('OpportunityForm.warnings');
  if (!post) return [];
  return [
    {
      words: t('same-post'),
      // In another tab, because leaving the form would lose what is written in it.
      help: (
        <a href={`/feed/${post.id}`} target="_blank" aria-label={t('seePostApart', { title: post.title })}>
          <span>{post.title}</span>
          <Icon name="open" />
        </a>
      ),
    },
  ];
}

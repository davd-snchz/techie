'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, useRef } from 'react';
import type { Opportunity } from '@/operations/opportunities';
import { Button } from '../../../ui/button';
import { DeleteQuestion } from '../../../ui/delete-question';
import { Icon } from '../../../ui/icons';
import styles from '../../../ui/menu.module.css';
import { useOver } from '../../../use-over';
import { removeOpportunity } from '../actions';

type Props = {
  opportunity: Opportunity;
  /** Its Post, if it has one, and whether others find it in the Feed. */
  post: { id: string; inTheFeed: boolean } | null;
  /** The Post that it is a copy of, while it is not worth publishing it again. */
  originalId: string | null;
  canBePublished: boolean;
};

/** What is done to an Opportunity less often: duplicating it, publishing it and, after asking, deleting it. */
export function More({ opportunity: { id, title }, post, originalId, canBePublished }: Props) {
  const t = useTranslations('Opportunity');
  const over = useOver();
  const htmlId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button type="button" ref={opener} popoverTarget={`${htmlId}-menu`}>
        <Icon name="more" />
        {t('more')}
      </Button>
      <div id={`${htmlId}-menu`} popover="auto" className={styles.menu}>
        <Link href={over(`/opportunities/${id}/duplicate`)}>
          <Icon name="duplicate" />
          {t('duplicate')}
        </Link>
        {post || originalId ? (
          <Link href={`/feed/${post?.id ?? originalId}`}>
            <Icon name="feed" />
            {t(post ? 'seeYourPost' : 'seeThePost')}
          </Link>
        ) : (
          canBePublished && (
            <Link href={over(`/opportunities/${id}/publish`)} scroll={false}>
              <Icon name="feed" />
              {t('publish')}
            </Link>
          )
        )}
        <button type="button" onClick={() => question.current?.showModal()}>
          <Icon name="remove" />
          {t('delete')}
        </button>
      </div>
      <DeleteQuestion
        ref={question}
        id={id}
        title={title}
        remove={removeOpportunity}
        also={post ? t(post.inTheFeed ? 'postStays' : 'passedPostStays') : undefined}
        onClose={() => opener.current?.focus()}
      />
    </>
  );
}

'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useActionState, useId, useRef } from 'react';
import type { Opportunity } from '@/operations/opportunities';
import { Button } from '../../../ui/button';
import { Problem } from '../../../ui/field';
import { Icon } from '../../../ui/icons';
import { removeOpportunity } from '../actions';
import styles from './more.module.css';

type Props = {
  opportunity: Opportunity;
  /** Its Post, if it has one. */
  postId: string | null;
  /** The Post that it is a copy of, while it is not worth publishing it again. */
  originalId: string | null;
  canBePublished: boolean;
};

/** What is done to an Opportunity less often: duplicating it, publishing it and, after asking, deleting it. */
export function More({ opportunity: { id, title }, postId, originalId, canBePublished }: Props) {
  const t = useTranslations('Opportunity');
  const htmlId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLDialogElement>(null);
  const [failed, remove] = useActionState(removing, false);

  return (
    <>
      <Button type="button" ref={opener} popoverTarget={`${htmlId}-menu`}>
        <Icon name="more" />
        {t('more')}
      </Button>
      <div id={`${htmlId}-menu`} popover="auto" className={styles.menu}>
        <Link href={`/opportunities/${id}/duplicate`}>
          <Icon name="duplicate" />
          {t('duplicate')}
        </Link>
        {postId || originalId ? (
          <Link href={`/feed/${postId ?? originalId}`}>
            <Icon name="feed" />
            {t(postId ? 'seeYourPost' : 'seeThePost')}
          </Link>
        ) : (
          canBePublished && (
            <Link href={`/opportunities/${id}/publish`} scroll={false}>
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
      <dialog
        ref={question}
        role="alertdialog"
        className={styles.question}
        aria-labelledby={`${htmlId}-question`}
        aria-describedby={`${htmlId}-permanent`}
        onClose={() => opener.current?.focus()}
      >
        <h3 id={`${htmlId}-question`}>{t('deleteThis', { title })}</h3>
        <p id={`${htmlId}-permanent`}>
          {t('permanent')}
          {postId && ` ${t('postStays')}`}
        </p>
        {failed && <Problem>{t('notDeleted')}</Problem>}
        <form action={remove} className={styles.answers}>
          <input type="hidden" name="id" value={id} />
          <Button quiet>
            <Icon name="remove" />
            {t('delete')}
          </Button>
          {/* React does not leave the attribute there, and it is what the browser looks for on opening. */}
          <Button type="button" ref={(button) => button?.setAttribute('autofocus', '')} onClick={() => question.current?.close()}>
            {t('cancel')}
          </Button>
        </form>
      </dialog>
    </>
  );
}

/** Says whether it failed. If not, it leads elsewhere. */
async function removing(_: boolean, form: FormData): Promise<boolean> {
  try {
    await removeOpportunity(form);
    return false;
  } catch (error) {
    unstable_rethrow(error);
    return true;
  }
}

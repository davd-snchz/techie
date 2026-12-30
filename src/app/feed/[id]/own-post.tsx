import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import type { Post } from '@/operations/feed';
import { Button } from '../../ui/button';
import { ButtonLink } from '../../ui/button-link';
import { DeleteQuestion } from '../../ui/delete-question';
import { Icon } from '../../ui/icons';
import { removePost } from '../actions';
import styles from './whole-post.module.css';

/** What its author can do with a Post. While they are blocked, only deleting it. */
export function OwnPost({ post: { id, title }, canEdit }: { post: Post; canEdit: boolean }) {
  const t = useTranslations('Post');
  const question = useRef<HTMLDialogElement>(null);
  return (
    <div className={styles.own}>
      {canEdit && (
        <ButtonLink main href={`/feed/${id}/edit`} scroll={false}>
          <Icon name="edit" />
          {t('edit')}
        </ButtonLink>
      )}
      <Button type="button" quiet onClick={() => question.current?.showModal()}>
        <Icon name="remove" />
        {t('delete')}
      </Button>
      <DeleteQuestion ref={question} id={id} title={title} remove={removePost} also={t('timelineStays')} />
    </div>
  );
}

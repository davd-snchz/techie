'use client';

import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useActionState, useId } from 'react';
import { Button } from './button';
import styles from './delete-question.module.css';
import { Problem } from './field';
import { Icon } from './icons';

type Props = {
  /** To open it with `showModal()`. */
  ref: React.Ref<HTMLDialogElement>;
  /** What would be deleted: its id, for `remove`, and its title. */
  id: string;
  title: string;
  /** Deletes it and leads elsewhere. */
  remove: (form: FormData) => Promise<void>;
  /** What else is true of deleting it, besides being permanent. */
  also?: string | undefined;
  /** What else has to be said to delete it, as fields of the form. */
  children?: React.ReactNode;
  onClose?: () => void;
};

/** Asks before deleting something for good. */
export function DeleteQuestion({ ref, id, title, remove, also, children, onClose }: Props) {
  const t = useTranslations('DeleteQuestion');
  const htmlId = useId();
  const [failed, action] = useActionState(removingWith(remove), false);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      className={styles.question}
      aria-labelledby={`${htmlId}-question`}
      aria-describedby={`${htmlId}-permanent`}
      onClose={onClose}
    >
      <h3 id={`${htmlId}-question`}>{t('deleteThis', { title })}</h3>
      <p id={`${htmlId}-permanent`}>
        {t('permanent')}
        {also && ` ${also}`}
      </p>
      {failed && <Problem>{t('notDeleted')}</Problem>}
      <form action={action} className={styles.form}>
        <input type="hidden" name="id" value={id} />
        {children}
        <div className={styles.answers}>
          <Button quiet>
            <Icon name="remove" />
            {t('delete')}
          </Button>
          {/* React does not leave the attribute there, and it is what the browser looks for on opening. */}
          <Button type="button" ref={(button) => button?.setAttribute('autofocus', '')} onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
            {t('cancel')}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

/** Says whether it failed. If not, it leads elsewhere. */
function removingWith(remove: Props['remove']) {
  return async (_: boolean, form: FormData): Promise<boolean> => {
    try {
      await remove(form);
      return false;
    } catch (error) {
      unstable_rethrow(error);
      return true;
    }
  };
}

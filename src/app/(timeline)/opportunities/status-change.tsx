'use client';

import { useTranslations } from 'next-intl';
import type { Status } from '@/rules/opportunity';
import { Button } from '../../ui/button';
import { Problem } from '../../ui/field';
import { changeStatus } from './actions';
import styles from './status-change.module.css';

/** What came of changing the Status of an Opportunity. */
export type StatusAnswer = { is: 'changed'; id: string; status: Status; previous: Status } | { is: 'failed' } | null;

/** For `useActionState`: changes the Status that the form says, and keeps the previous one to undo it. */
export async function saveStatus(before: StatusAnswer, form: FormData): Promise<StatusAnswer> {
  try {
    const answer = await changeStatus(form);
    // Choosing the one it already had changes nothing, and what could be undone still can.
    return answer?.status === answer?.previous ? before : answer && { is: 'changed', ...answer };
  } catch {
    return { is: 'failed' };
  }
}

/**
 * Says what changed and offers to undo it. Always there, because a screen reader only says what changes
 * inside a status it already knew.
 */
export function StatusChange({ answer, words, action }: { answer: StatusAnswer; words: string; action: (form: FormData) => void }) {
  const t = useTranslations('Status');
  return (
    <div role="status">
      {answer?.is === 'failed' && <Problem quiet>{t('notSaved')}</Problem>}
      {answer?.is === 'changed' && (
        <form action={action} className={styles.changed}>
          <p>{words}</p>
          <input type="hidden" name="id" value={answer.id} />
          <input type="hidden" name="status" value={answer.previous} />
          <Button>{t('undo')}</Button>
        </form>
      )}
    </div>
  );
}

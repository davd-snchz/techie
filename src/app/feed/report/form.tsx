'use client';

import { useTranslations } from 'next-intl';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { Button } from '../../ui/button';
import { ButtonLink } from '../../ui/button-link';
import { Problem } from '../../ui/field';
import { sendReport, type ReportAnswer } from './actions';
import styles from './form.module.css';
import { ReasonFields } from './reason-fields';

type Props = {
  id: string;
  seenEdits: number;
  /** Where the person was, and the same place saying that the Post is reported. */
  under: string;
  done: string;
};

type Answer = Extract<ReportAnswer, { is: 'wrong' | 'too-many' | 'blocked' }> | { is: 'not-sent' } | null;

/** Asks for the reason, sends the Report and leaves the person where they were. */
export function ReportForm({ id, seenEdits, under, done }: Props) {
  const t = useTranslations('Report');
  const router = useRouter();
  const [answer, action] = useActionState(send, null);

  async function send(_: Answer, form: FormData): Promise<Answer> {
    try {
      const sent = await sendReport(id, seenEdits, form);
      if (sent.is === 'wrong' || sent.is === 'too-many' || sent.is === 'blocked') return sent;
      // If the action itself led there, it would go up to the top.
      router.push(sent.is === 'reported' ? done : `/feed/${id}`, { scroll: false });
      router.refresh();
      return null;
    } catch (error) {
      unstable_rethrow(error);
      return { is: 'not-sent' };
    }
  }

  return (
    <form action={action} className={styles.form} noValidate>
      <p>{t('anonymous')}</p>
      <ReasonFields label={t('why')} words={() => ({ label: t('anythingElse') })} problem={answer?.is === 'wrong' ? answer.problem : null} />
      {answer?.is === 'too-many' && <Problem>{t('tooMany', { atMost: answer.atMost })}</Problem>}
      {answer?.is === 'blocked' && <Problem>{t('blocked')}</Problem>}
      {answer?.is === 'not-sent' && <Problem>{t('notSent')}</Problem>}
      <div className={styles.ways}>
        <Button main>{t('report')}</Button>
        <ButtonLink href={under} scroll={false}>
          {t('cancel')}
        </ButtonLink>
      </div>
    </form>
  );
}

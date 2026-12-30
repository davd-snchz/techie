'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../../ui/button';
import { Field, Problem } from '../../ui/field';
import type { CodeAnswer, SendProblem } from '../actions';
import { doWork } from '../do-work';
import styles from '../form.module.css';

type Props = {
  /** Where they are going, if the action needs it. */
  next?: string;
  tryCode: (before: CodeAnswer | null, form: FormData) => Promise<CodeAnswer | null>;
  sendAgain: (work: string) => Promise<'sent' | 'sent-if-account' | SendProblem>;
  /** What to say when no code can be sent today. */
  problems: Record<'few-left' | 'none-left', string>;
  /** What is said under the button. */
  note?: string;
  /** The link to do it in another way. */
  children: React.ReactNode;
};

/** Where a code is typed, and another one asked for. */
export function CodeForm({ next, tryCode, sendAgain, problems, note, children }: Props) {
  const t = useTranslations('Code');
  const sending = useTranslations('SignIn');
  const [tried, tryIt] = useActionState(tryCode, null);
  const [sent, sendIt] = useActionState(async () => sendAgain(await doWork()), null);

  return (
    <>
      <form action={tryIt} className={styles.form} noValidate>
        {next !== undefined && <input type="hidden" name="next" value={next} />}
        <Field
          className={styles.code}
          label={t('code')}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          problem={tried ? problem(tried) : undefined}
        />
        <Button main>{t('continue')}</Button>
        {note && <p className={styles.note}>{note}</p>}
      </form>
      <form action={sendIt} className={styles.form}>
        <div className={styles.ways}>
          <Button>{t('sendAgain')}</Button>
          {children}
        </div>
        {sent === 'sent' && <p role="status">{t('sentAgain')}</p>}
        {sent === 'sent-if-account' && <p role="status">{t('sentAgainIfAccount')}</p>}
        {sent && sent !== 'sent' && sent !== 'sent-if-account' && <Problem>{notSent(sent)}</Problem>}
      </form>
    </>
  );

  function problem(answer: CodeAnswer) {
    return answer === 'over' ? t('over') : t('wrong', { tries: answer.triesLeft });
  }

  function notSent(why: SendProblem) {
    return why === 'few-left' || why === 'none-left' ? problems[why] : sending(why);
  }
}

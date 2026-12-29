'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../../ui/button';
import { Field, Problem } from '../../ui/field';
import { sendCodeAgain, tryCode, type CodeAnswer } from '../actions';
import { doWork } from '../do-work';
import styles from '../form.module.css';

export function CodeForm({ next, back, googleInstead }: { next: string; back: string; googleInstead: boolean }) {
  const t = useTranslations('Code');
  const sending = useTranslations('SignIn');
  const [tried, tryIt] = useActionState(tryCode, null);
  const [sent, sendAgain] = useActionState(async () => sendCodeAgain(await doWork()), null);

  return (
    <>
      <form action={tryIt} className={styles.form} noValidate>
        <input type="hidden" name="next" value={next} />
        <Field
          className={styles.code}
          label={t('code')}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          problem={tried ? problem(tried) : undefined}
        />
        <Button main>{t('continue')}</Button>
      </form>
      <form action={sendAgain} className={styles.form}>
        <div className={styles.ways}>
          <Button>{t('sendAgain')}</Button>
          <Link href={back}>{t('otherEmail')}</Link>
        </div>
        {sent === 'sent' && <p role="status">{t('sentAgain')}</p>}
        {sent === 'sent-if-account' && <p role="status">{t('sentAgainIfAccount')}</p>}
        {sent && sent !== 'sent' && sent !== 'sent-if-account' && <Problem>{sending(sent, { google: String(googleInstead) })}</Problem>}
      </form>
    </>
  );

  function problem(answer: CodeAnswer) {
    return answer === 'over' ? t('over') : t('wrong', { tries: answer.triesLeft });
  }
}

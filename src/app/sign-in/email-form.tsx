'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { sendCode, type EmailAnswer } from './actions';
import { doWork } from './do-work';
import styles from './form.module.css';

export function EmailForm({ next, email, googleInstead }: { next: string; email: string | undefined; googleInstead: boolean }) {
  const t = useTranslations('SignIn');
  const [answer, action] = useActionState(workAndSend, null);

  return (
    <form action={action} className={styles.form} noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        label={t('email')}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={t('example')}
        defaultValue={answer?.email ?? email}
        note={t('noPassword')}
        problem={answer ? t(answer.problem, { google: String(googleInstead) }) : undefined}
      />
      <Button main>{t('send')}</Button>
    </form>
  );
}

async function workAndSend(before: EmailAnswer | null, form: FormData): Promise<EmailAnswer | null> {
  form.set('work', await doWork());
  return sendCode(before, form);
}

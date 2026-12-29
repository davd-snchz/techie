'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { sendCode } from './actions';
import styles from './form.module.css';

export function EmailForm({ next, email }: { next: string; email?: string | undefined }) {
  const t = useTranslations('SignIn');
  const [answer, action] = useActionState(sendCode, null);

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
        problem={answer ? t(answer.problem) : undefined}
      />
      <Button main>{t('send')}</Button>
    </form>
  );
}

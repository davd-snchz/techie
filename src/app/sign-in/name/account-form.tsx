'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { useBrowserTimeZone } from '../../browser-time-zone';
import { Button } from '../../ui/button';
import { Field, Problem } from '../../ui/field';
import { finishAccount } from '../actions';
import styles from '../form.module.css';

export function AccountForm({ next }: { next: string }) {
  const t = useTranslations('NewAccount');
  const [answer, action] = useActionState(finishAccount, null);
  const { publicName, age } = answer?.problems ?? {};

  return (
    <form action={action} className={styles.form} noValidate>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="timeZone" value={useBrowserTimeZone() ?? ''} />
      <Field
        label={t('publicName')}
        name="publicName"
        autoComplete="off"
        spellCheck={false}
        defaultValue={answer?.publicName}
        note={t('shown')}
        problem={publicName && t(publicName)}
      />
      <div className={styles.age}>
        <label>
          <input type="checkbox" name="age" value="yes" defaultChecked={answer?.age} aria-invalid={!!age} />
          {t('age')}
        </label>
        {age && <Problem>{t('ageMissing')}</Problem>}
      </div>
      <Button main>{t('create')}</Button>
    </form>
  );
}

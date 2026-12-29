'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { savePublicName } from './actions';
import styles from './page.module.css';
import { Saved } from './saved';

export function NameForm({ publicName }: { publicName: string }) {
  const t = useTranslations('Settings');
  const rules = useTranslations('NewAccount');
  const [answer, action, pending] = useActionState(savePublicName, null);
  const refused = answer && answer.is !== 'saved' ? answer : null;

  return (
    <form action={action} className={styles.setting} noValidate>
      <Field
        label={t('publicName')}
        name="publicName"
        autoComplete="off"
        spellCheck={false}
        defaultValue={refused?.publicName ?? publicName}
        note={rules('shown')}
        problem={refused ? rules(refused.is) : undefined}
      />
      <div className={styles.save}>
        <Button>{t('saveName')}</Button>
        <Saved when={answer?.is === 'saved' && !pending} />
      </div>
    </form>
  );
}

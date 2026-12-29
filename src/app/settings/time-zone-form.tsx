'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '../ui/button';
import { Select } from '../ui/select';
import { saveTimeZone } from './actions';
import styles from './page.module.css';
import { Saved } from './saved';

/** `children` are the options, which the server writes: each browser has its own list of zones. */
export function TimeZoneForm({ timeZone, children }: { timeZone: string; children: React.ReactNode }) {
  const t = useTranslations('Settings');
  const [answer, action, pending] = useActionState(saveTimeZone, null);

  return (
    <form action={action} className={styles.setting}>
      {/* With a `key`, because after sending a form a select goes back to the option it was born with. */}
      <Select key={timeZone} label={t('timeZone')} note={t('timeZoneMeans')} name="timeZone" defaultValue={timeZone}>
        {children}
      </Select>
      <div className={styles.save}>
        <Button>{t('saveTimeZone')}</Button>
        <Saved when={answer === 'saved' && !pending} />
      </div>
    </form>
  );
}

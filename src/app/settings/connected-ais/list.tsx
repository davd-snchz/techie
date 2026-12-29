'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button } from '../../ui/button';
import { disconnectAi } from './actions';
import styles from './page.module.css';

type Ai = { id: string; name: string; /** What tells it from another with the same name. */ facts: React.ReactNode };

/** The AIs that are connected, each one with a button that cuts its access. */
export function ConnectedAiList({ ais }: { ais: Ai[] }) {
  const t = useTranslations('ConnectedAis');
  const [answer, action] = useActionState(disconnectAi, null);
  /** Kept because, once disconnected, it is no longer in the list. */
  const [name, setName] = useState('');

  return (
    <>
      <p role="status" className={styles.answer}>{answer && t('disconnected', { name })}</p>
      {ais.length === 0 ? (
        <p>{t('none')}</p>
      ) : (
        <>
          <p className={styles.note}>{t('sameName')}</p>
          <ul className={styles.list} aria-label={t('title')}>
            {ais.map((ai) => (
              <li key={ai.id}>
                <div id={`ai-${ai.id}`}>
                  <h2>
                    <bdi>{ai.name}</bdi>
                  </h2>
                  {ai.facts}
                </div>
                <form action={action} onSubmit={() => setName(ai.name)}>
                  <input type="hidden" name="ai" value={ai.id} />
                  <Button aria-label={t('disconnectThis', { name: ai.name })} aria-describedby={`ai-${ai.id}`}>
                    {t('disconnect')}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

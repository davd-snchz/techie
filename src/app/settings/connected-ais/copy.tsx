'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '../../ui/button';
import styles from './page.module.css';

/** Something to take to another program, with a button that copies it. `label` says what the button copies. */
export function Copy({ text, label }: { text: string; label: string }) {
  const t = useTranslations('ConnectedAis');
  const [answer, setAnswer] = useState<'copied' | 'notCopied' | null>(null);

  async function copy() {
    setAnswer(null);
    try {
      await navigator.clipboard.writeText(text);
      setAnswer('copied');
    } catch {
      setAnswer('notCopied');
    }
  }

  return (
    <div className={styles.copy}>
      <code>{text}</code>
      <div>
        <Button type="button" aria-label={label} onClick={copy}>
          {t('copy')}
        </Button>
        <p role="status">{answer && t(answer)}</p>
      </div>
    </div>
  );
}

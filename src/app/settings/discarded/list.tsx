'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useActionState, useRef, useState } from 'react';
import { saveStatus, StatusChange } from '../../(timeline)/opportunities/status-change';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icons';
import { useKeptFocus } from '../../use-kept-focus';
import { over } from '../../view';
import styles from './page.module.css';

/** What was discarded, each one with a button to recover it, which can be undone. */
export function DiscardedList({ opportunities }: { opportunities: { id: string; title: string }[] }) {
  const t = useTranslations('Discarded');
  const list = useRef<HTMLUListElement>(null);
  useKeptFocus(usePathname() === '/settings/discarded', () => document.querySelector<HTMLElement>('main h1'), list);
  const [answer, action] = useActionState(saveStatus, null);
  /** Kept because, once recovered, it is no longer in the list. */
  const [recovered, setRecovered] = useState('');
  // Undoing it only puts it back in the list, where it can be seen.
  const shown = answer?.is === 'changed' && answer.status === 'discarded' ? null : answer;

  return (
    <>
      <StatusChange answer={shown} words={t('recovered', { title: recovered })} action={action} />
      {opportunities.length === 0 && <p>{t('none')}</p>}
      <ul ref={list} className={styles.list}>
        {opportunities.map(({ id, title }) => (
          <li key={id}>
            <Link id={`discarded-${id}`} href={over('/settings/discarded', `/opportunities/${id}`)} scroll={false}>
              {title}
            </Link>
            <form action={action} onSubmit={() => setRecovered(title)}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="pending" />
              <Button id={`recover-${id}`} aria-labelledby={`recover-${id} discarded-${id}`}>
                <Icon name="restore" />
                {t('recover')}
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}

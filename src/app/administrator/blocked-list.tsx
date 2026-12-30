'use client';

import { useTranslations } from 'next-intl';
import type { BlockedAccount } from '@/operations/administrator';
import { useDayOf, type Viewer } from '../feed/viewer';
import { Button } from '../ui/button';
import { Icon } from '../ui/icons';
import { unblock } from './actions';
import styles from './reports.module.css';

/** Each blocked account, by its Public Name, with the way to undo it: its Posts may no longer be among the reported ones. */
export default function BlockedAccountList({ blocked, viewer }: { blocked: BlockedAccount[]; viewer: Viewer }) {
  const t = useTranslations('Reports');
  const dayOf = useDayOf();
  return (
    <ul>
      {blocked.map(({ id, publicName, blockedAt, posts }) => (
        <li key={id} className={styles.blocked}>
          <div>
            <h3 id={`blocked-${id}`}>{publicName}</h3>
            <p className={styles.reason}>{t('blockedOn', { day: dayOf(blockedAt, viewer), count: posts })}</p>
          </div>
          <form action={unblock}>
            <input type="hidden" name="account" value={id} />
            <Button aria-describedby={`blocked-${id}`}>
              <Icon name="restore" />
              {t('unblock')}
            </Button>
          </form>
        </li>
      ))}
    </ul>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { placeOf, timeZoneToOffer } from '@/rules/time-zone';
import { useBrowserTimeZone } from './browser-time-zone';
import { chooseTimeZone, keepTimeZone } from './settings/actions';
import styles from './time-zone-offer.module.css';
import { Button } from './ui/button';

/** When the device is in another zone it offers to change that of the account, which never changes by itself. */
export function TimeZoneOffer(person: { timeZone: string; declinedTimeZones: string[] }) {
  const t = useTranslations('TimeZoneOffer');
  const offered = timeZoneToOffer(useBrowserTimeZone(), person);
  if (!offered) return null;

  const places = { account: placeOf(person.timeZone), device: placeOf(offered) };
  return (
    <aside className={styles.offer} aria-label={t('label')}>
      <p>{t('other', places)}</p>
      <div className={styles.answers}>
        <form action={chooseTimeZone}>
          <input type="hidden" name="timeZone" value={offered} />
          <Button>{t('use', places)}</Button>
        </form>
        <form action={keepTimeZone}>
          <input type="hidden" name="declined" value={offered} />
          <Button>{t('keep', places)}</Button>
        </form>
      </div>
    </aside>
  );
}

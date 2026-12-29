import { useLocale, useTranslations } from 'next-intl';
import type { SignedInDevice } from '@/operations/devices';
import { calendarDay, dayInWords } from '@/rules/day';
import { leave } from '../sign-in/actions';
import { Button } from '../ui/button';
import styles from './page.module.css';
import { closeDevice, closeOthers } from './ways-in/actions';

/** Where the person is signed in, with a button to sign out of each one. */
export function Devices({ devices, timeZone }: { devices: SignedInDevice[]; timeZone: string }) {
  const t = useTranslations('Settings');
  const language = useLocale();
  const day = (moment: Date) => dayInWords(calendarDay(moment, timeZone), language);

  return (
    <section className={styles.setting}>
      <h2>{t('devices')}</h2>
      <ul className={styles.devices}>
        {devices.map(({ id, browser, system, signedInAt, lastUsedAt, current }) => {
          const known = browser && system ? 'both' : browser ? 'browser' : system ? 'system' : 'none';
          const device = t('device', { known, browser: browser ?? '', system: system ?? '' });
          return (
            <li key={id}>
              <div>
                <p>{device}</p>
                <p className={styles.note}>
                  {current ? t('thisDevice') : t('deviceDates', { signedIn: day(signedInAt), lastUsed: day(lastUsedAt) })}
                </p>
              </div>
              {current ? (
                <form action={leave}>
                  <Button>{t('signOut')}</Button>
                </form>
              ) : (
                <form action={closeDevice}>
                  <input type="hidden" name="device" value={id} />
                  <Button aria-label={t('signOutDevice', { device })}>{t('signOut')}</Button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      {devices.length > 1 && (
        <form action={closeOthers}>
          <Button>{t('signOutOthers')}</Button>
        </form>
      )}
    </section>
  );
}

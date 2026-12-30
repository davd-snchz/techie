import { useTranslations } from 'next-intl';
import type { Notice } from '@/operations/reports';
import { ContactAddress } from '../../privacy/contact-address';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icons';
import { closeBlockNotice, closeNotice } from '../actions';
import styles from './notices.module.css';

/** What the Administrator did to Posts of the person, until they close it. */
export function Notices({ notices }: { notices: Notice[] }) {
  const t = useTranslations('Notices');
  return notices.map(({ id, postTitle, reason, words }) => (
    <section key={id} aria-labelledby={`notice-${id}`} className={styles.notice}>
      <Icon name="remove" />
      <div className={styles.words}>
        <p id={`notice-${id}`}>{t(`deleted.${reason}`, { title: postTitle })}</p>
        {words && <p className={styles.why}>{words}</p>}
        <p>{t.rich('disagree', { email: () => <ContactAddress /> })}</p>
      </div>
      <form action={closeNotice}>
        <input type="hidden" name="id" value={id} />
        <Button aria-describedby={`notice-${id}`}>{t('understood')}</Button>
      </form>
    </section>
  ));
}

/** That the Administrator has blocked their account, and what that means, until they close it. */
export function BlockNotice() {
  const t = useTranslations('Notices');
  return (
    <section aria-labelledby="notice-block" className={styles.notice}>
      <Icon name="block" />
      <div className={styles.words}>
        <p id="notice-block">{t('blocked')}</p>
        <p>{t('whatItMeans')}</p>
        <p>{t.rich('disagree', { email: () => <ContactAddress /> })}</p>
      </div>
      <form action={closeBlockNotice}>
        <Button aria-describedby="notice-block">{t('understood')}</Button>
      </form>
    </section>
  );
}

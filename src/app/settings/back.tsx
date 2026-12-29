import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '../ui/icons';
import styles from './back.module.css';

/** The way back from a page of Settings. */
export function Back() {
  const t = useTranslations('Settings');
  return (
    <Link href="/settings" className={styles.back}>
      <Icon name="back" />
      {t('title')}
    </Link>
  );
}

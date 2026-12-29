import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './back.module.css';

/** The way back from a page of Settings. */
export function Back() {
  const t = useTranslations('Settings');
  return (
    <Link href="/settings" className={styles.back}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 4L2 12L10 20L12 18L7.4 13.4H22V10.6H7.4L12 6Z" />
      </svg>
      {t('title')}
    </Link>
  );
}

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './link.module.css';

/** The quiet way from the Timeline to what has passed. It is only there when something has. */
export function PassedLink() {
  const t = useTranslations('Passed');
  return (
    <Link href="/passed" scroll={false} className={styles.link}>
      {t('title')}
    </Link>
  );
}

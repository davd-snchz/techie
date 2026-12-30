import { useTranslations } from 'next-intl';
import { Icon } from '../../ui/icons';
import styles from '../feed-view.module.css';

/** Said once a Post has been reported. */
export function JustReported() {
  const t = useTranslations('Report');
  return (
    <p role="status" className={styles.done}>
      <Icon name="report" />
      {t('reported')}
    </p>
  );
}

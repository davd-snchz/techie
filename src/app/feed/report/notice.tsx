import { useTranslations } from 'next-intl';
import { Icon } from '../../ui/icons';
import styles from '../feed-view.module.css';

/** Said once a Post has been reported. */
export function ReportedNotice() {
  const t = useTranslations('Report');
  return (
    <p role="status" className={styles.notice}>
      <Icon name="report" />
      {t('reported')}
    </p>
  );
}

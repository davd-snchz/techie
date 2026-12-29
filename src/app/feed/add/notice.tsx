import { useTranslations } from 'next-intl';
import { Icon } from '../../ui/icons';
import styles from '../feed-view.module.css';

/** Said once a Post has been added. The way to the copy is where "Add" was. */
export function AddedNotice() {
  const t = useTranslations('AddPost');
  return (
    <p role="status" className={styles.notice}>
      <Icon name="applied" />
      {t('added')}
    </p>
  );
}

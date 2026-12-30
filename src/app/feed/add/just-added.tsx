import { useTranslations } from 'next-intl';
import { Icon } from '../../ui/icons';
import styles from '../feed-view.module.css';

/** Said once a Post has been added. The way to the copy is where "Add" was. */
export function JustAdded() {
  const t = useTranslations('AddPost');
  return (
    <p role="status" className={styles.done}>
      <Icon name="applied" />
      {t('added')}
    </p>
  );
}

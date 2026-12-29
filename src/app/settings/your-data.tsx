import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '../ui/icons';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import styles from './page.module.css';

export function YourData() {
  const t = useTranslations('YourData');
  return (
    <section className={styles.setting}>
      <h2>{t('title')}</h2>
      <p className={styles.note}>{t.rich('what', { privacy: (words) => <Link href="/privacy">{words}</Link> })}</p>
      <div className={styles.ways}>
        {/* A form and not a link, which Next.js would try to open as a page. */}
        <form action="/settings/download">
          <Button>{t('download')}</Button>
        </form>
        <ButtonLink quiet href="/settings/delete">
          <Icon name="remove" />
          {t('delete')}
        </ButtonLink>
      </div>
    </section>
  );
}

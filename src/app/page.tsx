import Image from 'next/image';
import { useTranslations } from 'next-intl';
import lockup from '@brand/assets/lockup-day.svg';
import { now } from '@/clock';
import { LanguageSwitch } from './language-switch';
import styles from './page.module.css';
import { Today } from './today';

export default function FirstPage() {
  const t = useTranslations('FirstPage');

  return (
    <div className={styles.page}>
      <header>
        <Image src={lockup} alt="Techie" height={32} loading="eager" />
      </header>
      <main className={styles.main}>
        <h1 className={styles.purpose}>{t('purpose')}</h1>
        <p className={styles.today}>
          <Today now={now().toISOString()} />
        </p>
      </main>
      <footer className={styles.footer} data-surface="night">
        <LanguageSwitch />
      </footer>
    </div>
  );
}

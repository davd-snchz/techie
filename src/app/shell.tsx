import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import lockup from '@brand/assets/lockup-day.svg';
import { signInPath } from '@/rules/return-path';
import { LanguageSwitch } from './language-switch';
import styles from './shell.module.css';

/** What surrounds a page. `link` is the way at the top right, if any. */
export function Shell({ link, slim = false, children }: { link?: 'signIn' | 'settings'; slim?: boolean; children: React.ReactNode }) {
  const t = useTranslations('Header');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/">
          <Image src={lockup} alt="Techie" height={32} loading="eager" />
        </Link>
        {link && (
          <Link className={styles.link} href={link === 'signIn' ? signInPath : '/settings'}>
            {t(link)}
          </Link>
        )}
      </header>
      {slim ? <main className={styles.slim}>{children}</main> : children}
      <footer className={styles.footer} data-surface="night">
        <LanguageSwitch />
      </footer>
    </div>
  );
}

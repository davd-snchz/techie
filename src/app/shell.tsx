import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import lockupDay from '@brand/assets/lockup-day.svg';
import lockupNight from '@brand/assets/lockup-night.svg';
import { surfaceOf } from '@/rules/day-or-night';
import { signInPath } from '@/rules/return-path';
import { LanguageSwitch } from './language-switch';
import { currentPerson } from './person';
import styles from './shell.module.css';

type Props = { link?: 'signIn' | 'settings'; slim?: boolean; foot?: boolean; children: React.ReactNode };

/** What surrounds a page. `link` is the way at the top right, if any. */
export async function Shell({ link, slim = false, foot = true, children }: Props) {
  const t = await getTranslations('Header');
  const privacy = await getTranslations('Privacy');
  const surface = surfaceOf((await currentPerson())?.dayOrNight ?? 'by-view', 'day');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/">
          <Image src={surface === 'day' ? lockupDay : lockupNight} alt="Techie" height={32} loading="eager" />
        </Link>
        {link && (
          <Link className={styles.link} href={link === 'signIn' ? signInPath : '/settings'}>
            {t(link)}
          </Link>
        )}
      </header>
      {slim ? <main className={styles.slim}>{children}</main> : children}
      {foot && (
        <footer className={styles.footer} data-surface={surface === 'day' ? 'night' : 'day'}>
          <LanguageSwitch />
          <Link className={styles.link} href="/privacy">
            {privacy('title')}
          </Link>
        </footer>
      )}
    </div>
  );
}

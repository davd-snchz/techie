import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import lockupDay from '@brand/assets/lockup-day.svg';
import lockupNight from '@brand/assets/lockup-night.svg';
import { surfaceOf, type Surface } from '@/rules/day-or-night';
import { signInPath } from '@/rules/return-path';
import { LanguageSwitch } from './language-switch';
import { NavigationBar, WideNavigation, type Place } from './navigation';
import { currentPerson } from './person';
import styles from './shell.module.css';

type Props = {
  /** Where in the navigation the page is. Without it there is no navigation. */
  at?: Place;
  /** Whether it offers to sign in, at the top right. */
  signIn?: boolean;
  slim?: boolean;
  foot?: boolean;
  /** How the view is, unless the person has chosen one for all: day, except the Galaxy. */
  ofTheView?: Surface;
  /** Whether it takes just the screen, with what is inside filling what the header leaves. */
  full?: boolean;
  children: React.ReactNode;
};

/** What surrounds a page. */
export async function Shell({ at, signIn = false, slim = false, foot = true, ofTheView = 'day', full = false, children }: Props) {
  const t = await getTranslations('Header');
  const privacy = await getTranslations('Privacy');
  const surface = surfaceOf((await currentPerson())?.dayOrNight ?? 'by-view', ofTheView);

  return (
    <div data-surface={surface} className={full ? styles.full : undefined}>
      <div className={styles.page}>
        <header className={styles.header}>
          <Link href="/">
            <Image src={surface === 'day' ? lockupDay : lockupNight} alt="Techie" height={32} loading="eager" />
          </Link>
          {at && <WideNavigation at={at} />}
          {signIn && (
            <Link className={styles.link} href={signInPath}>
              {t('signIn')}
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
      {at && <NavigationBar at={at} />}
    </div>
  );
}

import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import lockupDay from '@brand/assets/lockup-day.svg';
import lockupNight from '@brand/assets/lockup-night.svg';
import { surfaceOf } from '@/rules/day-or-night';
import { signInPath } from '@/rules/return-path';
import { addressHeader } from './address-header';
import { LanguageSwitch } from './language-switch';
import { NavigationBar, VisitorNavigation, WideNavigation, type Place } from './navigation';
import { currentPerson } from './person';
import styles from './shell.module.css';

type Props = {
  /** Where in the navigation the page is. Without it there is no navigation. A visitor gets their own, with "Sign in". */
  at?: Place;
  /** For the front page of a visitor, which is in no view: whether it has their navigation. */
  signIn?: boolean;
  slim?: boolean;
  foot?: boolean;
  children: React.ReactNode;
};

/** What surrounds a page. */
export async function Shell({ at, signIn = false, slim = false, foot = true, children }: Props) {
  const t = await getTranslations('Header');
  const privacy = await getTranslations('Privacy');
  const person = await currentPerson();
  const surface = surfaceOf(person?.dayOrNight ?? 'by-view', 'day');
  const visitor = signIn || (at && !person);
  // From a view, a visitor comes back to where they were.
  const address = at && (await headers()).get(addressHeader);

  return (
    <>
      <div className={styles.page}>
        <header className={styles.header}>
          <Link href="/">
            <Image src={surface === 'day' ? lockupDay : lockupNight} alt="Techie" height={32} loading="eager" />
          </Link>
          {at && person && <WideNavigation at={at} />}
          {visitor && (
            <>
              <VisitorNavigation at={at} />
              <Link className={styles.link} href={address ? `${signInPath}?${new URLSearchParams({ next: address })}` : signInPath}>
                {t('signIn')}
              </Link>
            </>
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
      {at && person && <NavigationBar at={at} />}
    </>
  );
}

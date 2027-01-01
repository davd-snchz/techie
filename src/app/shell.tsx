import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import lockupDay from '@brand/assets/lockup-day.svg';
import lockupNight from '@brand/assets/lockup-night.svg';
import { surfaceOf, type Surface } from '@/rules/day-or-night';
import { landingPath } from '@/rules/language';
import { signInPath } from '@/rules/return-path';
import { addressHeader } from './address-header';
import { OnlyComingBack } from './feed/only-coming-back';
import { LanguageSwitch } from './language-switch';
import { NavigationBar, VisitorNavigation, WideNavigation, type Place } from './navigation';
import { currentPerson } from './person';
import styles from './shell.module.css';

type Props = {
  /** Where in the navigation the page is. Without it there is no navigation. A visitor gets their own, with "Sign in". */
  at?: Place;
  /** For the landing, which is in no view: whether a visitor has "Sign in". */
  signIn?: boolean;
  slim?: boolean;
  foot?: boolean;
  /** For a view that already has a heavy block, which the foot is anywhere else. */
  lightFoot?: boolean;
  /** How the view is, unless the person has chosen one for all: day, except the Galaxy. */
  ofTheView?: Surface;
  /** Whether it takes just the screen, with what is inside filling what the header leaves. Any other page scrolls under it. */
  full?: boolean;
  children: React.ReactNode;
};

/** What surrounds a page. */
export async function Shell({ at, signIn = false, slim = false, foot = true, lightFoot = false, ofTheView = 'day', full = false, children }: Props) {
  const t = await getTranslations('Header');
  const privacy = await getTranslations('Privacy');
  const person = await currentPerson();
  const surface = surfaceOf(person?.dayOrNight ?? 'by-view', ofTheView);
  const visitor = !person && (signIn || at);
  // From a view, a visitor comes back to where they were.
  const address = at && (await headers()).get(addressHeader);

  return (
    <div data-surface={surface} className={full ? styles.full : undefined}>
      <div className={styles.page}>
        <header className={full ? styles.header : `${styles.header} ${styles.stays}`}>
          <Link href={person ? '/' : landingPath(await getLocale())}>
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
          <footer className={`${styles.footer} ${lightFoot ? styles.light : styles.heavy}`} data-surface={lightFoot ? surface : surface === 'day' ? 'night' : 'day'}>
            <LanguageSwitch />
            <Link className={styles.link} href="/privacy">
              {privacy('title')}
            </Link>
          </footer>
        )}
      </div>
      {at && person && <NavigationBar at={at} />}
      {person && <OnlyComingBack />}
    </div>
  );
}

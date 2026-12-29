import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './navigation.module.css';
import { ButtonLink } from './ui/button-link';
import { Icon } from './ui/icons';

export type Place = 'timeline' | 'galaxy' | 'settings';

const newOpportunity = '/opportunities/new';

/** The views that exist, with the way to add an Opportunity. Of the two, only the one that fits the screen is there. */
export function WideNavigation({ at }: { at: Place }) {
  const t = useTranslations('Navigation');
  return (
    <nav className={styles.wide} aria-label={t('label')}>
      <Link href="/" className={styles.link} aria-current={at === 'timeline' ? 'page' : undefined}>
        {t('timeline')}
      </Link>
      <Link href="/galaxy" className={styles.link} aria-current={at === 'galaxy' ? 'page' : undefined}>
        {t('galaxy')}
      </Link>
      <span className={styles.add}>
        <ButtonLink main href={newOpportunity} scroll={false}>
          <Icon name="add" />
          {t('add')}
        </ButtonLink>
      </span>
      <Link href="/settings" className={styles.link} aria-current={at === 'settings' ? 'page' : undefined}>
        {t('settings')}
      </Link>
    </nav>
  );
}

export function NavigationBar({ at }: { at: Place }) {
  const t = useTranslations('Navigation');
  return (
    <nav className={styles.bar} aria-label={t('label')}>
      <Link href="/" aria-current={at === 'timeline' ? 'page' : undefined}>
        <Icon name="timeline" />
        {t('timeline')}
      </Link>
      <Link href="/galaxy" aria-current={at === 'galaxy' ? 'page' : undefined}>
        <Icon name="galaxy" />
        {t('galaxy')}
      </Link>
      <Link href={newOpportunity} scroll={false} className={styles.main}>
        <Icon name="add" />
        {t('add')}
      </Link>
      <Link href="/settings" aria-current={at === 'settings' ? 'page' : undefined}>
        <Icon name="account" />
        {t('settings')}
      </Link>
    </nav>
  );
}

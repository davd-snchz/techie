import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './navigation.module.css';
import { ButtonLink } from './ui/button-link';
import { Icon } from './ui/icons';
import { over } from './view';

export type Place = 'timeline' | 'galaxy' | 'feed' | 'settings';

/** The form opens over the view that the person is in, if it is one of those with their Opportunities. */
const newOpportunity = (at: Place) => over(at === 'galaxy' ? '/galaxy' : '/', '/opportunities/new');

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
      <FeedLink at={at} />
      <span className={styles.add}>
        {/* A view has one main button, and that of the Feed is its own. */}
        <ButtonLink main={at !== 'feed'} href={newOpportunity(at)} scroll={false}>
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

/** For whoever has no account: only what they can see, at the top on a phone too. The landing is in none of the views. */
export function VisitorNavigation({ at }: { at: Place | undefined }) {
  const t = useTranslations('Navigation');
  return (
    <nav className={styles.visitor} aria-label={t('label')}>
      <FeedLink at={at} />
    </nav>
  );
}

function FeedLink({ at }: { at: Place | undefined }) {
  const t = useTranslations('Navigation');
  return (
    <Link href="/feed" className={styles.link} aria-current={at === 'feed' ? 'page' : undefined}>
      {t('feed')}
    </Link>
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
      <Link href={newOpportunity(at)} scroll={false} className={styles.main}>
        <Icon name="add" />
        {t('add')}
      </Link>
      <Link href="/feed" aria-current={at === 'feed' ? 'page' : undefined}>
        <Icon name="feed" />
        {t('feed')}
      </Link>
      <Link href="/settings" aria-current={at === 'settings' ? 'page' : undefined}>
        <Icon name="account" />
        {t('settings')}
      </Link>
    </nav>
  );
}

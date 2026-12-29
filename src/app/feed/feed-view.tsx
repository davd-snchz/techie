import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { feedPage, type FeedPage } from '@/operations/feed';
import type { Person } from '@/operations/sign-in';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import styles from './feed-view.module.css';
import { inTheList } from './in-the-list';
import { PostList } from './post-list';

/** The Feed, for anyone. `published` is the Post that has just brought its author here. */
export async function FeedView({ published }: { published?: string | string[] | undefined }) {
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? null;
  const moment = now();
  const page = inTheList(await feedPage(appDatabase(), { person, timeZone, now: moment }));
  const isNew = page.posts.some(({ id, mine }) => mine && id === published);
  return <Feed person={person} page={page} now={moment} isNew={isNew} />;
}

function Feed({ person, page, now, isNew }: { person: Person | null; page: FeedPage; now: Date; isNew: boolean }) {
  const t = useTranslations('Feed');
  const isEmpty = page.posts.length === 0;
  const nothing = <Nothing hasAccount={!!person} />;
  return (
    <Shell at="feed">
      <main className={styles.feed}>
        <header className={styles.header}>
          <h1>{t('title')}</h1>
          {!isEmpty && <Publish hasAccount={!!person} />}
        </header>
        {isNew && (
          <p role="status" className={styles.notice}>
            <Icon name="feed" />
            {t('published')}
          </p>
        )}
        {isEmpty ? nothing : <PostList first={page} now={now} timeZone={person?.timeZone ?? null} nothing={nothing} />}
      </main>
    </Shell>
  );
}

/** With an account, what they have published is beside it. On a phone that is in Settings. */
function Publish({ hasAccount }: { hasAccount: boolean }) {
  const t = useTranslations('Feed');
  return (
    <div className={styles.publish}>
      {hasAccount && (
        <Link href="/feed/mine" className={styles.mine}>
          {t('mine')}
        </Link>
      )}
      <ButtonLink main href="/feed/publish" scroll={false}>
        <Icon name="feed" />
        {t('publish')}
      </ButtonLink>
    </div>
  );
}

function Nothing({ hasAccount }: { hasAccount: boolean }) {
  const t = useTranslations('Feed');
  return (
    <div className={styles.nothing}>
      <svg viewBox="0 35 240 80" aria-hidden="true">
        <path d="M0 70L170 75L0 84ZM40 50L150 56L40 58ZM70 98L160 94L70 103Z" />
        <path className={styles.star} d="M206 41L211 70L240 75L211 80L206 109L201 80L172 75L201 70Z" />
      </svg>
      <h2>{t('nothing')}</h2>
      <p>{t('foundSomething')}</p>
      <Publish hasAccount={hasAccount} />
    </div>
  );
}

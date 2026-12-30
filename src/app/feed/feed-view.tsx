import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { feedPage, type FeedPage } from '@/operations/feed';
import type { Person } from '@/operations/sign-in';
import { addressOfFeed, wholeFeed, type FeedSearch } from '@/rules/feed-search';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import styles from './feed-view.module.css';
import { inTheList } from './in-the-list';
import { PostList } from './post-list';
import { ReportedNotice } from './report/notice';
import { ownReports } from './report/own-reports';
import { ClearSearch, SearchForm } from './search-form';

type Asked = string | string[] | undefined;

/** The Feed, or what a search finds in it, for anyone. `published` and `reported` are the Post with which the person has just done that. */
export async function FeedView({ published, reported, search = wholeFeed }: { published?: Asked; reported?: Asked; search?: FeedSearch }) {
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? null;
  const moment = now();
  const page = inTheList(await feedPage(appDatabase(), { person, timeZone, now: moment, search }));
  const isNew = page.posts.some(({ id, mine }) => mine && id === published);
  const reports = await ownReports();
  return <Feed person={person} search={search} page={page} now={moment} isNew={isNew} reports={reports} isReported={reports.some((id) => id === reported)} />;
}

type Props = { person: Person | null; search: FeedSearch; page: FeedPage; now: Date; isNew: boolean; reports: string[]; isReported: boolean };

function Feed({ person, search, page, now, isNew, reports, isReported }: Props) {
  const t = useTranslations('Feed');
  const address = addressOfFeed(search);
  const isSearch = address !== '/feed';
  const isEmpty = page.posts.length === 0;
  const nothing = isSearch ? <NothingMatches /> : <Nothing hasAccount={!!person} />;
  return (
    <Shell at="feed">
      <main className={styles.feed}>
        <header className={styles.header}>
          <h1 tabIndex={-1}>{t('title')}</h1>
          {(isSearch || !isEmpty) && <Publish hasAccount={!!person} />}
        </header>
        {isNew && (
          <p role="status" className={styles.notice}>
            <Icon name="feed" />
            {t('published')}
          </p>
        )}
        {isReported && <ReportedNotice />}
        {(isSearch || !isEmpty) && <SearchForm search={search} nothingMatches={isEmpty} />}
        {isEmpty ? (
          nothing
        ) : (
          <PostList key={address} first={page} search={search} now={now} timeZone={person?.timeZone ?? null} reports={reports} nothing={nothing} />
        )}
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

/** There are others, but none like the ones looked for. */
function NothingMatches() {
  const t = useTranslations('Feed');
  return (
    <div className={styles.nothing}>
      <h2>{t('nothingMatches')}</h2>
      <p>{t('tryOthers')}</p>
      <ClearSearch />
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

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { feedPage, type FeedPage } from '@/operations/feed';
import type { Copies } from '@/operations/add-post';
import type { Person } from '@/operations/sign-in';
import { addressOfFeed, cleared, looksForSomething, orders, wholeFeed, type FeedSearch } from '@/rules/feed-search';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { ChoiceLinks } from '../ui/choice';
import { Icon } from '../ui/icons';
import { JustAdded } from './add/just-added';
import styles from './feed-view.module.css';
import { inTheList } from './in-the-list';
import { amBlocked } from './own-block';
import { ownCopies } from './own-copies';
import { PostList } from './post-list';
import { JustReported } from './report/just-reported';
import { ownReports } from './report/own-reports';
import { ClearSearch, SearchForm } from './search-form';

type Given = {
  search?: FeedSearch;
  /** The Post that the person has just published, added or reported, as the address says. */
  published?: string | string[] | undefined;
  added?: string | string[] | undefined;
  reported?: string | string[] | undefined;
  /** The one that they have just upvoted, if they had to sign in to do it. */
  upvoted?: string | string[] | undefined;
  /** The Post that a layer over it is about. */
  under?: string;
};

/** The Feed, or what a search finds in it, for anyone. */
export async function FeedView({ search = wholeFeed, published, added, reported, upvoted, under }: Given) {
  const person = await currentPerson();
  const timeZone = person?.timeZone ?? null;
  const moment = now();
  const page = inTheList(await feedPage(appDatabase(), { person, timeZone, now: moment, search }));
  const isNew = page.posts.some(({ id, mine }) => mine && id === published);
  const copies = await ownCopies();
  const justAdded = typeof added === 'string' && added in copies ? added : null;
  const reports = await ownReports();
  return (
    <Feed
      person={person}
      blocked={await amBlocked()}
      search={search}
      page={page}
      now={moment}
      isNew={isNew}
      copies={copies}
      added={justAdded}
      reports={reports}
      isReported={reports.some((id) => id === reported)}
      sought={under ?? (typeof upvoted === 'string' ? upvoted : null)}
      covered={!!under}
    />
  );
}

type Props = {
  person: Person | null;
  /** Whether they are, and then nothing here offers to publish. */
  blocked: boolean;
  search: FeedSearch;
  page: FeedPage;
  now: Date;
  isNew: boolean;
  copies: Copies;
  added: string | null;
  reports: string[];
  isReported: boolean;
  /** The Post that the person comes back to. */
  sought: string | null;
  covered: boolean;
};

function Feed({ person, blocked, search, page, now, isNew, copies, added, reports, isReported, sought, covered }: Props) {
  const t = useTranslations('Feed');
  const address = addressOfFeed(search);
  const isSearch = looksForSomething(search);
  const isEmpty = page.posts.length === 0;
  const nothing = isSearch ? <NothingMatches search={search} /> : <Nothing hasAccount={!!person} canPublish={!blocked} />;
  return (
    <Shell at="feed">
      <main className={styles.feed}>
        <header className={styles.header}>
          <h1 tabIndex={-1}>{t('title')}</h1>
          {(isSearch || !isEmpty) && <Publish hasAccount={!!person} canPublish={!blocked} />}
        </header>
        {isNew && (
          <p role="status" className={styles.done}>
            <Icon name="feed" />
            {t('published')}
          </p>
        )}
        {isReported && <JustReported />}
        {added && <JustAdded />}
        {(isSearch || !isEmpty) && <Order search={search} />}
        {(isSearch || !isEmpty) && <SearchForm search={search} nothingMatches={isEmpty} />}
        {isEmpty ? (
          nothing
        ) : (
          <PostList
            key={address}
            first={page}
            search={search}
            now={now}
            reader={person?.publicName ?? null}
            timeZone={person?.timeZone ?? null}
            blocked={blocked}
            copies={copies}
            added={added}
            reports={reports}
            isBack={!!sought || !!added || isReported}
            sought={sought}
            covered={covered}
            nothing={nothing}
          />
        )}
      </main>
    </Shell>
  );
}

/** With an account, what they have published is beside it. On a phone that is in Settings. */
function Publish({ hasAccount, canPublish }: { hasAccount: boolean; canPublish: boolean }) {
  const t = useTranslations('Feed');
  const mine = useTranslations('MyPosts');
  return (
    <div className={styles.publish}>
      {hasAccount && (
        <Link href="/feed/mine" className={styles.mine}>
          {mine('title')}
        </Link>
      )}
      {canPublish && (
        <ButtonLink main href="/feed/publish" scroll={false}>
          <Icon name="feed" />
          {t('publish')}
        </ButtonLink>
      )}
    </div>
  );
}

/** The two tabs, which keep what is looked for. */
function Order({ search }: { search: FeedSearch }) {
  const t = useTranslations('Feed');
  const options = orders.map((order) => ({ href: addressOfFeed({ ...search, order }), words: t(`orders.${order}`), isCurrent: order === search.order }));
  return <ChoiceLinks label={t('order')} options={options} />;
}

/** There are others, but none like the ones looked for. */
function NothingMatches({ search }: { search: FeedSearch }) {
  const t = useTranslations('Feed');
  return (
    <div className={styles.nothing}>
      <h2>{t('nothingMatches')}</h2>
      <p>{t('tryOthers')}</p>
      <ClearSearch to={addressOfFeed(cleared(search))} />
    </div>
  );
}

function Nothing({ hasAccount, canPublish }: { hasAccount: boolean; canPublish: boolean }) {
  const t = useTranslations('Feed');
  return (
    <div className={styles.nothing}>
      <svg viewBox="0 35 240 80" aria-hidden="true">
        <path d="M0 70L170 75L0 84ZM40 50L150 56L40 58ZM70 98L160 94L70 103Z" />
        <path className={styles.star} d="M206 41L211 70L240 75L211 80L206 109L201 80L172 75L201 70Z" />
      </svg>
      <h2>{t('nothing')}</h2>
      {canPublish && <p>{t('foundSomething')}</p>}
      <Publish hasAccount={hasAccount} canPublish={canPublish} />
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import type { FeedPage, Post } from '@/operations/feed';
import { alreadyHad } from '@/rules/feed-page';
import type { FeedSearch } from '@/rules/feed-search';
import { datesOf } from '@/rules/next-date';
import { aheadEverywhere, isAhead, pageSize } from '@/rules/post';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import { Dates } from '../ui/facts';
import { Problem } from '../ui/field';
import { Icon } from '../ui/icons';
import { exactDate, TimeLeft, TimeLeftInWords } from '../ui/time-left';
import { writtenByPeople } from '../ui/web-link';
import { moreOfTheFeed } from './actions';
import styles from './post-list.module.css';
import { Byline, PostFacts, PostShape } from './post-words';
import { UpvoteButton, UpvoteCount, UpvoteProblem, useUpvote } from './upvote';
import { standingFor, useViewer, type Viewer } from './viewer';

type Loaded = FeedPage & { first: FeedPage; shown: number };

/**
 * What has been asked for after each first page. Coming back from a Post, Next.js draws the Feed with the same
 * first page, and so it is as long as it was. On loading it again there is another one.
 */
const kept = new WeakMap<FeedPage, Loaded>();

type Props = {
  first: FeedPage;
  search: FeedSearch;
  now: Date;
  /** The one of the account. Without it, the one of the browser counts. */
  timeZone: string | null;
  /** What to say if all of them turn out to have passed for whoever looks. */
  nothing: React.ReactNode;
};

/** The Posts, as a list on a wide screen and as thin rows on a phone: the styles leave the one that fits. */
export function PostList({ first, search, now, timeZone, nothing }: Props) {
  const t = useTranslations('Feed');
  const viewer = useViewer(now, timeZone);
  const [last, setLast] = useState<Loaded | undefined>(() => kept.get(first));
  const [failed, setFailed] = useState(false);
  /** The row that is open on a phone. */
  const [open, setOpen] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  /** Where the next Posts begin, to go on reading from there. */
  const goTo = useRef<number | null>(null);

  const { posts, more, shown } = last?.first === first ? last : { ...first, shown: pageSize };
  const ahead = posts.filter((post) => (viewer ? isAhead(post, viewer.now, viewer.timeZone) : aheadEverywhere(post, now)));
  const inSight = ahead.slice(0, shown);

  useEffect(() => {
    if (goTo.current === null) return;
    const next = list.current?.children[goTo.current];
    if (next instanceof HTMLElement) next.focus({ preventScroll: true });
    goTo.current = null;
  }, [last]);

  async function showMore() {
    if (!viewer) return;
    let next: Loaded = { first, posts, more, shown: shown + pageSize };
    try {
      if (more && ahead.length < next.shown) {
        const page = await moreOfTheFeed(alreadyHad(search.order, posts), viewer.timeZone, search);
        // With more of them than can be said one by one, some may come again.
        const others = page.posts.filter(({ id }) => !posts.some((post) => post.id === id));
        next = { ...next, posts: [...posts, ...others], more: page.more };
      }
      goTo.current = inSight.length;
      kept.set(first, next);
      setLast(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  if (viewer && ahead.length === 0 && !more) return nothing;
  return (
    <>
      <ul ref={list} className={styles.list}>
        {inSight.map((post) => (
          <li key={post.id} tabIndex={-1}>
            <WidePost post={post} viewer={viewer} hasAccount={!!timeZone} />
            <Row
              post={post}
              viewer={viewer}
              hasAccount={!!timeZone}
              isOpen={post.id === open}
              toggle={() => setOpen(post.id === open ? null : post.id)}
            />
          </li>
        ))}
      </ul>
      {(more || ahead.length > shown) && (
        <form action={showMore} className={styles.more}>
          {failed && <Problem>{t('notLoaded')}</Problem>}
          <Button>{t('more')}</Button>
        </form>
      )}
    </>
  );
}

type PostProps = { post: Post; viewer: Viewer | null; hasAccount: boolean };

/** The Next Date of a Post of the list. None of them has passed. */
function nextOf(post: Post, viewer: Viewer | null) {
  const stands = viewer && standingFor(post, viewer);
  return stands?.is === 'ahead' ? stands.next : null;
}

function WidePost({ post, viewer, hasAccount }: PostProps) {
  const t = useTranslations('Feed');
  const language = useLocale();
  const id = useId();
  const upvote = useUpvote(post);
  const next = nextOf(post, viewer);
  return (
    <article className={styles.wide}>
      <div className={styles.upvote}>
        <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} describedBy={id} />
      </div>
      <h2 id={id} className={styles.title}>
        <Link href={`/feed/${post.id}`} prefetch={false}>
          {post.title}
        </Link>
      </h2>
      <p className={styles.when}>
        {next && (
          <>
            <strong className={next.urgent ? styles.urgent : undefined}>
              <TimeLeftInWords date={next} />
            </strong>{' '}
            <span className={styles.date}>{exactDate(next, language)}</span>
          </>
        )}
      </p>
      <div className={styles.shape}>{next && viewer && <PostShape post={post} next={next} viewer={viewer} />}</div>
      <PostFacts post={post} />
      <Byline post={post} viewer={viewer} />
      <UpvoteProblem upvote={upvote} />
      {post.mine && <p className={styles.mine}>{t('yours')}</p>}
    </article>
  );
}

/** A thin row that opens in place. Only then it has the very large count. */
function Row({ post, viewer, hasAccount, isOpen, toggle }: PostProps & { isOpen: boolean; toggle: () => void }) {
  const t = useTranslations('Feed');
  const id = useId();
  const upvote = useUpvote(post);
  const next = nextOf(post, viewer);
  return (
    <article className={styles.row}>
      <h2>
        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={toggle}>
          <span className={styles.title}>{post.title}</span>{' '}
          <span className={`${styles.when} ${next?.urgent ? styles.urgent : ''}`}>{next && <TimeLeftInWords date={next} />}</span>{' '}
          <UpvoteCount upvotes={upvote.upvotes} className={styles.upvotes} />
        </button>
      </h2>
      {isOpen && next && viewer && (
        <div id={id} className={styles.open}>
          <TimeLeft standing={{ is: 'ahead', next }} />
          <Byline post={post} viewer={viewer} />
          <Dates dates={datesOf({ ...post, status: 'pending' }, viewer.now, viewer.timeZone)} />
          <PostFacts post={post} />
          {post.description && <p className={styles.description}>{post.description}</p>}
          <UpvoteProblem upvote={upvote} />
          <div className={styles.buttons}>
            {!post.mine && <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} flat />}
            {post.link && (
              <ButtonLink href={post.link} rel={writtenByPeople}>
                <Icon name="open" />
                {t('website')}
              </ButtonLink>
            )}
            <ButtonLink href={`/feed/${post.id}`} prefetch={false}>
              {t('readAll')}
            </ButtonLink>
          </div>
        </div>
      )}
    </article>
  );
}

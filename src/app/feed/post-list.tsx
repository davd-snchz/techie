'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { Copies, Copy } from '@/operations/add-post';
import type { FeedPage, Post } from '@/operations/feed';
import { alreadyHad } from '@/rules/feed-page';
import { addressOfFeed, type FeedSearch, type Order } from '@/rules/feed-search';
import { aheadEverywhere, isAhead, pageSize } from '@/rules/post';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import { Dates } from '../ui/facts';
import { Problem } from '../ui/field';
import { Icon } from '../ui/icons';
import { exactDate, TimeLeft, TimeLeftInWords } from '../ui/time-left';
import unseen from '../ui/unseen.module.css';
import { writtenByPeople } from '../ui/web-link';
import { moreOfTheFeed } from './actions';
import { AddButton } from './add/button';
import styles from './post-list.module.css';
import { Byline, PostFacts, PostShape } from './post-words';
import { PostMore } from './report/more';
import { UpvoteButton, UpvoteCount, UpvoteProblem, useUpvote } from './upvote';
import { datesFor, standingFor, useViewer, type Viewer } from './viewer';

type Loaded = FeedPage & {
  first: FeedPage;
  shown: number;
  /** The row that is open on a phone. */
  open: string | null;
};

type Left = Loaded & {
  /** Of which search, and whose. */
  address: string;
  reader: string | null;
  /** Whether it was under a layer about a Post. */
  covered: boolean;
  /** How far down they were. */
  height: number;
};

/**
 * How someone left the list, only in their browser and until they load the page again. So it is as long as it was
 * on coming back from a Post, or from adding or reporting one, wherever they were in it.
 */
let left: Left | undefined;
const remember = (list: Left) => void (left = list);

/**
 * The list from its first page, and what had been asked for after it if they come back. Then Next.js draws the same
 * first page, except around adding or reporting a Post. On going to the Feed again it starts afresh, without what is no longer there.
 */
function goOn(first: FeedPage, order: Order, address: string, reader: string | null, isBack: boolean): Loaded {
  const start = { ...first, first, shown: pageSize, open: null };
  if (left?.address !== address || left.reader !== reader || !(isBack || left.covered || left.first === first)) return start;
  const { posts, more, shown, open } = left;
  if (order === 'most-voted') {
    // Someone may have upvoted meanwhile, and the list does not move because of it.
    const fresh = new Map(first.posts.map((post) => [post.id, post]));
    const same = posts.map((post) => fresh.get(post.id) ?? post);
    for (const { id } of posts) fresh.delete(id);
    return { first, posts: same, more: more || fresh.size > 0, shown, open };
  }
  const end = posts.findIndex(({ id }) => id === first.posts.at(-1)?.id);
  if (end === -1 || !first.more) return { ...start, open };
  return { first, posts: [...first.posts, ...posts.slice(end + 1)], more, shown, open };
}

type Props = {
  first: FeedPage;
  search: FeedSearch;
  now: Date;
  /** Their Public Name, or nothing without an account. */
  reader: string | null;
  /** The one of the account. Without it, the one of the browser counts. */
  timeZone: string | null;
  /** Whether they can neither upvote nor report. */
  blocked: boolean;
  /** What they have in their Timeline of each Post, and the one that they have just added. */
  copies: Copies;
  added: string | null;
  /** The Posts that they have reported. */
  reports: string[];
  /** Whether they come back from a layer about a Post, or are still in it. */
  isBack: boolean;
  /** Whether it is under one. */
  covered: boolean;
  /** What to say if all of them turn out to have passed for whoever looks. */
  nothing: React.ReactNode;
};

/** The Posts, as a list on a wide screen and as thin rows on a phone: the styles leave the one that fits. */
export function PostList({ first, search, now, reader, timeZone, blocked, copies, added, reports, isBack, covered, nothing }: Props) {
  const t = useTranslations('Feed');
  const viewer = useViewer(now, timeZone);
  const address = addressOfFeed(search);
  const [last, setLast] = useState(() => goOn(first, search.order, address, reader, isBack));
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  /** Where the next Posts begin, to go on reading from there. */
  const goTo = useRef<number | null>(null);

  const loaded = last.first === first ? last : goOn(first, search.order, address, reader, isBack);
  const { posts, more, shown, open } = loaded;
  const ahead = posts.filter((post) => (viewer ? isAhead(post, viewer.now, viewer.timeZone) : aheadEverywhere(post, now)));
  const inSight = ahead.slice(0, shown);

  useEffect(() => {
    if (goTo.current === null) return;
    const next = list.current?.children[goTo.current];
    if (next instanceof HTMLElement) next.focus({ preventScroll: true });
    goTo.current = null;
  }, [last]);

  // Opening a layer and closing it draw the page again. In between it can be too short to stay where they were.
  useLayoutEffect(() => {
    if (left?.address === address && (covered || left.covered)) scrollTo({ top: left.height, behavior: 'instant' });
    return () => {
      if (left) remember({ ...left, height: scrollY });
    };
  }, [address, covered]);

  useEffect(() => remember({ ...loaded, address, reader, covered, height: scrollY }));

  // The button that was pressed is no longer there, and what replaces it says that it was added.
  useEffect(() => {
    if (!added) return;
    const all = list.current?.querySelectorAll<HTMLElement>(`[data-post="${CSS.escape(added)}"] [data-already]`) ?? [];
    // One of them is not in sight, and does not get the focus.
    for (const link of all) link.focus({ preventScroll: true });
  }, [added]);

  async function showMore() {
    if (!viewer) return;
    let next: Loaded = { ...loaded, shown: shown + pageSize };
    try {
      if (more && ahead.length < next.shown) {
        const page = await moreOfTheFeed(alreadyHad(search.order, posts), viewer.timeZone, search);
        // With more of them than can be said one by one, some may come again.
        const others = page.posts.filter(({ id }) => !posts.some((post) => post.id === id));
        next = { ...next, posts: [...posts, ...others], more: page.more };
      }
      goTo.current = inSight.length;
      setLast(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  const about = (post: Post): ItemProps => ({
    post,
    viewer,
    hasAccount: !!timeZone,
    blocked,
    copy: copies[post.id],
    preview: addressOfFeed(search, `/feed/add/${post.id}`),
    report: addressOfFeed(search, `/feed/report/${post.id}`),
    reported: reports.includes(post.id),
  });

  if (viewer && ahead.length === 0 && !more) return nothing;
  return (
    <>
      <ul ref={list} className={styles.list}>
        {inSight.map((post) => (
          <li key={post.id} tabIndex={-1} data-post={post.id}>
            <WidePost {...about(post)} />
            <Row {...about(post)} isOpen={post.id === open} toggle={() => setLast({ ...loaded, open: post.id === open ? null : post.id })} />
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

type PostProps = { post: Post; viewer: Viewer | null; copy: Copy | undefined };
/** `preview` is where it is added, and `report` where it is reported. */
type ItemProps = PostProps & { hasAccount: boolean; blocked: boolean; preview: string; report: string; reported: boolean };

/** The Next Date of a Post of the list. None of them has passed. */
function nextOf({ post, viewer, copy }: PostProps) {
  const stands = viewer && standingFor(post, viewer, copy);
  return stands?.is === 'ahead' ? stands.next : null;
}

function WidePost({ post, viewer, hasAccount, blocked, copy, preview, report, reported }: ItemProps) {
  const t = useTranslations('Feed');
  const language = useLocale();
  const id = useId();
  const upvote = useUpvote(post);
  const next = nextOf({ post, viewer, copy });
  return (
    <article className={styles.wide}>
      <div className={styles.upvote}>
        <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} blocked={blocked} describedBy={id} />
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
      {post.mine ? (
        <p className={styles.mine}>{t('yours')}</p>
      ) : (
        <div className={styles.add}>
          <AddButton copy={copy} preview={preview} describedBy={id} />
          {(reported || !blocked) && <PostMore reported={reported} report={report} describedBy={id} />}
        </div>
      )}
    </article>
  );
}

type RowProps = ItemProps & { isOpen: boolean; toggle: () => void };

/** A thin row that opens in place. Only then it has the very large count. */
function Row({ post, viewer, hasAccount, blocked, copy, preview, report, reported, isOpen, toggle }: RowProps) {
  const t = useTranslations('Feed');
  const add = useTranslations('AddPost');
  const id = useId();
  const upvote = useUpvote(post);
  const next = nextOf({ post, viewer, copy });
  return (
    <article className={styles.row}>
      <h2>
        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={toggle}>
          <span className={styles.title}>{post.title}</span>{' '}
          {copy && (
            <span className={styles.check}>
              <Icon name="applied" />
              <span className={unseen.unseen}>{add('already')}</span>
            </span>
          )}{' '}
          <span className={`${styles.when} ${next?.urgent ? styles.urgent : ''}`}>{next && <TimeLeftInWords date={next} />}</span>{' '}
          <UpvoteCount upvotes={upvote.upvotes} className={styles.upvotes} />
        </button>
      </h2>
      {isOpen && next && viewer && (
        <div id={id} className={styles.open}>
          <TimeLeft standing={{ is: 'ahead', next }} />
          <Byline post={post} viewer={viewer} />
          <Dates dates={datesFor(post, viewer, copy)} />
          <PostFacts post={post} />
          {post.description && <p className={styles.description}>{post.description}</p>}
          <UpvoteProblem upvote={upvote} />
          <div className={styles.buttons}>
            {!post.mine && <AddButton main copy={copy} preview={preview} />}
            {!post.mine && <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} blocked={blocked} flat />}
            {post.link && (
              <ButtonLink href={post.link} rel={writtenByPeople}>
                <Icon name="open" />
                {t('website')}
              </ButtonLink>
            )}
            <ButtonLink href={`/feed/${post.id}`} prefetch={false}>
              {t('readAll')}
            </ButtonLink>
            {!post.mine && (reported || !blocked) && <PostMore reported={reported} report={report} />}
          </div>
        </div>
      )}
    </article>
  );
}

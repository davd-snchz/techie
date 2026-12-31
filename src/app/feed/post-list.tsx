'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Copies, Copy } from '@/operations/add-post';
import type { FeedPage, Post } from '@/operations/feed';
import { alreadyHad, joinPages } from '@/rules/feed-page';
import { addressOfFeed, type FeedSearch, type Order } from '@/rules/feed-search';
import type { DateSeen } from '@/rules/next-date';
import { aheadEverywhere, isAhead, pageSize } from '@/rules/post';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import { Dates } from '../ui/facts';
import fading from '../ui/faded.module.css';
import { Problem } from '../ui/field';
import { Icon } from '../ui/icons';
import { exactDate, TimeLeft, TimeLeftInWords } from '../ui/time-left';
import { useEscape } from '../ui/use-escape';
import { useOnlyCloses } from '../ui/use-only-closes';
import unseen from '../ui/unseen.module.css';
import { writtenByPeople } from '../ui/web-link';
import { moreOfTheFeed } from './actions';
import { AddButton } from './add/button';
import { keepOpen, keptOpen } from './open-in-tab';
import styles from './post-list.module.css';
import { Byline, PostFacts, PostShape } from './post-words';
import { PostMore } from './report/more';
import { UpvoteButton, UpvoteCount, UpvoteProblem, useUpvote } from './upvote';
import { datesFor, standingFor, useViewer, type Viewer } from './viewer';

type Loaded = FeedPage & {
  first: FeedPage;
  shown: number;
  /** The Post that is open in place. */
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
  const { shown, open } = left;
  const joined = joinPages(order, first, left);
  return joined ? { ...joined, first, shown, open } : { ...start, open };
}

const has = ({ posts }: FeedPage, id: string) => posts.some((post) => post.id === id);
/** How far down a Post is looked for. Each page is work for the server, and anyone can write the address of a Post. */
const mostPages = 10;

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
  /** The Post that they come back to, perhaps after signing in. */
  sought: string | null;
  /** Whether it is under one. */
  covered: boolean;
  /** What to say if all of them turn out to have passed for whoever looks. */
  nothing: React.ReactNode;
};

/** The Posts, as a list on a wide screen and as thin rows on a phone: the styles leave the one that fits. */
export function PostList({ first, search, now, reader, timeZone, blocked, copies, added, reports, isBack, sought, covered, nothing }: Props) {
  const t = useTranslations('Feed');
  const viewer = useViewer(now, timeZone);
  const address = addressOfFeed(search);
  const [last, setLast] = useState(() => goOn(first, search.order, address, reader, isBack));
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const onlyCloses = useOnlyCloses();
  /** Where the next Posts begin, to go on reading from there. */
  const goTo = useRef<number | null>(null);
  /** The Post that has just been found again. */
  const found = useRef<{ id: string; wasPressed: boolean } | null>(null);
  /** Where a Post was when it was pressed, to keep it there while another one closes above it. */
  const pressed = useRef<{ id: string; top: number } | null>(null);

  const loaded = last.first === first ? last : goOn(first, search.order, address, reader, isBack);
  const { posts, more, shown, open } = loaded;
  const ahead = posts.filter((post) => (viewer ? isAhead(post, viewer.now, viewer.timeZone) : aheadEverywhere(post, now)));
  const inSight = ahead.slice(0, shown);
  const isOneOpen = has({ posts: inSight, more }, open ?? '');

  const boxOf = (id: string) => list.current?.querySelector<HTMLElement>(`[data-post="${CSS.escape(id)}"]`);

  function toggle(id: string) {
    const box = boxOf(id);
    pressed.current = box ? { id, top: box.getBoundingClientRect().top } : null;
    setLast({ ...loaded, open: id === open ? null : id });
  }

  useLayoutEffect(() => {
    if (!pressed.current) return;
    const { id, top } = pressed.current;
    pressed.current = null;
    const box = boxOf(id);
    if (box) scrollBy({ top: box.getBoundingClientRect().top - top, behavior: 'instant' });
  }, [last]);

  useEscape(() => {
    if (!isOneOpen || !open) return;
    const box = boxOf(open);
    // What had the focus may go away. One of the two titles is not in sight, and does not get it.
    if (box?.contains(document.activeElement)) {
      for (const title of box.querySelectorAll<HTMLElement>('h2 a')) title.focus({ preventScroll: true });
    }
    toggle(open);
  });

  useEffect(() => {
    if (goTo.current === null) return;
    const next = list.current?.children[goTo.current];
    if (next instanceof HTMLElement) next.focus({ preventScroll: true });
    goTo.current = null;
  }, [last]);

  // Signing in draws the list from its beginning, for someone else than the visitor who was in it, and with Google the
  // page is even another one. So whoever comes back is taken again to the Post in which they pressed something.
  const seek = useEffectEvent(async (goal: string, open: string | null) => {
    if (!viewer) return;
    const wanted = open ? [goal, open] : [goal];
    let next = loaded;
    try {
      for (let pages = 1; pages < mostPages && next.more && !wanted.every((id) => has(next, id)); pages += 1) next = await withMore(next, viewer.timeZone);
    } catch {
      // They are at the beginning of the Feed, which is also right.
    }
    if (!has(next, goal)) return;
    const place = Math.max(...wanted.map((wanted) => next.posts.findIndex(({ id }) => id === wanted)));
    found.current = { id: goal, wasPressed: goal === sought };
    setLast({ ...next, shown: Math.ceil((place + 1) / pageSize) * pageSize, open });
  });
  // Before the effect that remembers how the list is now.
  useEffect(() => {
    if (!reader || (left?.address === address && left.reader === reader)) return;
    const kept = keptOpen(address);
    // Whoever only signed in goes back to the one that they had open.
    const goal = sought ?? (kept?.hasAccount === false ? kept.open : null);
    if (goal) void Promise.resolve().then(() => seek(goal, kept ? kept.open : goal));
  }, [sought, reader, address]);

  useEffect(() => {
    if (!found.current) return;
    const { id, wasPressed } = found.current;
    const post = boxOf(id);
    found.current = null;
    post?.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (covered || !wasPressed) return;
    // One of the two is not in sight, and does not get the focus.
    for (const button of post?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? []) button.focus({ preventScroll: true });
  }, [last, covered]);

  // Opening a layer and closing it draw the page again. In between it can be too short to stay where they were.
  useLayoutEffect(() => {
    if (left?.address === address && (covered || left.covered)) scrollTo({ top: left.height, behavior: 'instant' });
    return () => {
      if (left) remember({ ...left, height: scrollY });
    };
  }, [address, covered]);

  useEffect(() => {
    remember({ ...loaded, address, reader, covered, height: scrollY });
    keepOpen({ address, hasAccount: !!reader, open });
  });

  // The button that was pressed is no longer there, and what replaces it says that it was added.
  useEffect(() => {
    if (!added) return;
    const all = list.current?.querySelectorAll<HTMLElement>(`[data-post="${CSS.escape(added)}"] [data-already]`) ?? [];
    // One of them is not in sight, and does not get the focus.
    for (const link of all) link.focus({ preventScroll: true });
  }, [added]);

  async function withMore(list: Loaded, timeZone: string): Promise<Loaded> {
    const page = await moreOfTheFeed(alreadyHad(search.order, list.posts), timeZone, search);
    // With more of them than can be said one by one, some may come again.
    const others = page.posts.filter(({ id }) => !has(list, id));
    return { ...list, posts: [...list.posts, ...others], more: page.more };
  }

  async function showMore() {
    if (!viewer) return;
    let next: Loaded = { ...loaded, shown: shown + pageSize };
    try {
      if (more && ahead.length < next.shown) {
        next = await withMore(next, viewer.timeZone);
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
    copy: copies[post.id],
    acting: {
      hasAccount: !!timeZone,
      blocked,
      from: address,
      preview: addressOfFeed(search, `/feed/add/${post.id}`),
      report: addressOfFeed(search, `/feed/report/${post.id}`),
      reported: reports.includes(post.id),
    },
    isOpen: post.id === open,
    toggle: () => toggle(post.id),
  });

  if (viewer && ahead.length === 0 && !more) return nothing;
  return (
    <>
      <ul ref={list} className={styles.list} {...onlyCloses}>
        {inSight.map((post) => (
          <li
            key={post.id}
            tabIndex={-1}
            data-post={post.id}
            className={isOneOpen ? (post.id === open ? styles.chosen : `${styles.faded} ${fading.faded}`) : undefined}
            onClick={(event) => {
              if (isForTheBox(event.target)) toggle(post.id);
            }}
          >
            <WidePost {...about(post)} />
            <Row {...about(post)} />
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
/** What the buttons of a Post need to know. */
type Acting = {
  hasAccount: boolean;
  /** Whether they can neither upvote nor report. */
  blocked: boolean;
  /** The address of the list, to come back to it. */
  from: string;
  /** Where it is added, and where it is reported. */
  preview: string;
  report: string;
  /** Whether they have already reported it. */
  reported: boolean;
};
type ItemProps = PostProps & {
  acting: Acting;
  isOpen: boolean;
  toggle: () => void;
};

/** Whether what was pressed is the Post itself: neither something with its own job, nor the end of selecting its text. */
const isForTheBox = (pressed: EventTarget) =>
  pressed instanceof Element && !pressed.closest('a, button, [popover]') && getSelection()?.isCollapsed !== false;

/** The Next Date of a Post of the list. None of them has passed. */
function nextOf({ post, viewer, copy }: PostProps) {
  const stands = viewer && standingFor(post, viewer, copy);
  return stands?.is === 'ahead' ? stands.next : null;
}

type TitleProps = Pick<ItemProps, 'post' | 'isOpen' | 'toggle'> & {
  /** The id of what it opens. */
  opens: string;
  children: React.ReactNode;
};

/**
 * What opens a Post in place. It is a link to its page, for another tab and for when there is no JavaScript, and a
 * button as soon as there is.
 */
function Title({ post, isOpen, toggle, opens, children }: TitleProps) {
  const isReady = useSyncExternalStore(neverChanges, () => true, () => false);
  const asButton = isReady && ({ role: 'button', 'aria-expanded': isOpen, 'aria-controls': isOpen ? opens : undefined } as const);
  return (
    <Link
      {...asButton}
      href={`/feed/${post.id}`}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        toggle();
      }}
      onKeyDown={(event) => {
        // A link only knows of Enter.
        if (event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) toggle();
      }}
    >
      {children}
    </Link>
  );
}

const neverChanges = () => () => {};

function WidePost({ post, viewer, copy, acting, isOpen, toggle }: ItemProps) {
  const { hasAccount, blocked, from, preview, report, reported } = acting;
  const t = useTranslations('Feed');
  const language = useLocale();
  const id = useId();
  const opens = useId();
  const upvote = useUpvote(post, from);
  const next = nextOf({ post, viewer, copy });
  return (
    <article className={styles.wide}>
      <div className={styles.upvote}>
        <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} blocked={blocked} describedBy={id} />
      </div>
      <h2 id={id} className={styles.title}>
        <Title post={post} isOpen={isOpen} toggle={toggle} opens={opens}>
          {post.title}
        </Title>
      </h2>
      {isOpen && next && viewer ? (
        <div id={opens} className={styles.open}>
          <OpenPost post={post} next={next} viewer={viewer} copy={copy} />
          <UpvoteProblem upvote={upvote} />
          <div className={styles.buttons}>
            <WaysToRead post={post} />
          </div>
        </div>
      ) : (
        <>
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
        </>
      )}
      {post.mine ? (
        <p className={styles.mine}>{t('yours')}</p>
      ) : (
        <div className={styles.add}>
          <AddButton copy={copy} preview={preview} describedBy={id} />
          <PostMore reported={reported} blocked={blocked} report={report} describedBy={id} />
        </div>
      )}
    </article>
  );
}

/** What an open Post says, on any screen. Only then it has the very large count. */
function OpenPost({ post, next, viewer, copy }: { post: Post; next: DateSeen; viewer: Viewer; copy: Copy | undefined }) {
  return (
    <>
      <TimeLeft standing={{ is: 'ahead', next }} />
      <Byline post={post} viewer={viewer} />
      <Dates dates={datesFor(post, viewer, copy)} />
      <PostFacts post={post} />
      {post.description && <p className={styles.description}>{post.description}</p>}
    </>
  );
}

/** Its website, if it has one, and its own page. */
function WaysToRead({ post }: { post: Post }) {
  const t = useTranslations('Feed');
  return (
    <>
      {post.link && (
        <ButtonLink href={post.link} rel={writtenByPeople}>
          <Icon name="open" />
          {t('website')}
        </ButtonLink>
      )}
      <ButtonLink href={`/feed/${post.id}`} prefetch={false}>
        {t('readAll')}
      </ButtonLink>
    </>
  );
}

/** The thin row of a phone. */
function Row({ post, viewer, copy, acting, isOpen, toggle }: ItemProps) {
  const { hasAccount, blocked, from, preview, report, reported } = acting;
  const add = useTranslations('AddPost');
  const id = useId();
  const upvote = useUpvote(post, from);
  const next = nextOf({ post, viewer, copy });
  return (
    <article className={styles.row}>
      <h2>
        <Title post={post} isOpen={isOpen} toggle={toggle} opens={id}>
          <span className={styles.title}>{post.title}</span>{' '}
          {copy && (
            <span className={styles.check}>
              <Icon name="applied" />
              <span className={unseen.unseen}>{add('already')}</span>
            </span>
          )}{' '}
          <span className={`${styles.when} ${next?.urgent ? styles.urgent : ''}`}>{next && <TimeLeftInWords date={next} />}</span>{' '}
          <UpvoteCount upvotes={upvote.upvotes} className={styles.upvotes} />
        </Title>
      </h2>
      {isOpen && next && viewer && (
        <div id={id} className={styles.open}>
          <OpenPost post={post} next={next} viewer={viewer} copy={copy} />
          <UpvoteProblem upvote={upvote} />
          <div className={styles.buttons}>
            {!post.mine && <AddButton copy={copy} preview={preview} />}
            {!post.mine && <UpvoteButton post={post} upvote={upvote} hasAccount={hasAccount} blocked={blocked} flat />}
            <WaysToRead post={post} />
            {!post.mine && <PostMore reported={reported} blocked={blocked} report={report} />}
          </div>
        </div>
      )}
    </article>
  );
}

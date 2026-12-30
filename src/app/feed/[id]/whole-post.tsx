'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { Copy } from '@/operations/add-post';
import type { Post } from '@/operations/feed';
import { landingPath } from '@/rules/language';
import { BackLink } from '../../ui/back-link';
import { Dates, Fact, Facts } from '../../ui/facts';
import { Icon } from '../../ui/icons';
import { TimeLeft } from '../../ui/time-left';
import { domainOf, writtenByPeople } from '../../ui/web-link';
import { AddButton } from '../add/button';
import { JustAdded } from '../add/just-added';
import { Byline, PostShape } from '../post-words';
import { PostMore } from '../report/more';
import { JustReported } from '../report/just-reported';
import { UpvoteButton, UpvoteProblem, useUpvote } from '../upvote';
import { datesFor, standingFor, useViewer } from '../viewer';
import { OwnPost } from './own-post';
import styles from './whole-post.module.css';

type Props = {
  post: Post;
  now: Date;
  /** The one of the account. Without one, whoever looks is told what Techie is. */
  timeZone: string | null;
  /** Whether whoever looks is blocked. If the Post is theirs, only they see it. */
  blocked: boolean;
  /** What whoever looks has of it in their Timeline, and whether they have just added it. */
  copy: Copy | undefined;
  added: boolean;
  /** Whether they have reported it, and whether they have just done so. */
  reported: boolean;
  justReported: boolean;
  /** Whether they have just signed in to upvote it and could not. */
  upvoteRefused: boolean;
};

/** All that a Post says. What depends on the zone of a visitor is written by their browser. */
export function WholePost({ post, now, timeZone, blocked, copy, added, reported, justReported, upvoteRefused }: Props) {
  const t = useTranslations('Post');
  const words = useTranslations('Opportunity');
  const language = useLocale();
  const viewer = useViewer(now, timeZone);
  const stands = viewer && standingFor(post, viewer, copy);
  const upvote = useUpvote(post, `/feed/${post.id}`, blocked && upvoteRefused ? 'blocked' : null);
  const button = { post, upvote, hasAccount: !!timeZone, blocked, passed: stands?.is === 'passed' };
  const canAdd = !!copy || stands?.is === 'ahead';
  const { title, category, mode, place, description, link } = post;

  return (
    <main className={styles.post}>
      {!timeZone && (
        <Link href={landingPath(language)} className={styles.whatTechieIs}>
          {t('whatTechieIs')}
        </Link>
      )}
      {/* Once it has passed, or while it is hidden, its author only finds it among theirs. */}
      {post.mine && (blocked || stands?.is === 'passed') ? (
        <BackLink href="/feed/mine">{t('mine')}</BackLink>
      ) : (
        <BackLink href="/feed">{t('back')}</BackLink>
      )}
      {reported && justReported && <JustReported />}
      {added && copy && <JustAdded />}
      {post.mine && blocked && (
        <p className={styles.passed}>
          <Icon name="block" />
          {t('onlyYou')}
        </p>
      )}
      {stands?.is === 'passed' && (
        <p className={styles.passed}>
          <Icon name="date" />
          <span>
            {t('passed')}
            {post.mine && !blocked && ` ${t('comesBack')}`}
          </span>
        </p>
      )}
      <div className={styles.top}>
        <div className={post.mine ? undefined : styles.beside}>
          <UpvoteButton {...button} />
        </div>
        <header>
          <h1>{title}</h1>
          <Byline post={post} viewer={viewer} />
        </header>
      </div>
      <UpvoteProblem upvote={upvote} />
      {viewer && stands ? (
        <>
          <div>
            <TimeLeft standing={stands} />
            {stands.is === 'ahead' && <PostShape post={post} next={stands.next} viewer={viewer} />}
          </div>
          <Dates dates={datesFor(post, viewer, copy)} />
        </>
      ) : (
        <div className={styles.waiting} />
      )}
      {(category || mode || place) && (
        <Facts>
          {category && (
            <Fact name={words('category')}>
              <Icon name={category} />
              {words(`categories.${category}`)}
            </Fact>
          )}
          {mode && <Fact name={words('mode')}>{words(`modes.${mode}`)}</Fact>}
          {place && <Fact name={words('place')}>{place}</Fact>}
        </Facts>
      )}
      {description && <p className={styles.description}>{description}</p>}
      {link ? (
        <a href={link} rel={writtenByPeople} className={styles.link}>
          <Icon name="open" />
          <span>
            <strong>{domainOf(link)}</strong> <span className={styles.quiet}>{t('outside')}</span>
          </span>
        </a>
      ) : (
        <p className={styles.unlinked}>
          <Icon name="unlinked" />
          {t('noLink')}
        </p>
      )}
      {post.mine ? (
        <OwnPost post={post} canEdit={!blocked} />
      ) : (
        <div className={styles.ways}>
          <div className={canAdd ? styles.add : styles.upvote}>
            {canAdd && <AddButton main copy={copy} preview={`/feed/${post.id}/add`} />}
            <div className={styles.upvote}>
              <UpvoteButton {...button} flat />
            </div>
          </div>
          {(reported || !blocked) && <PostMore reported={reported} report={`/feed/${post.id}/report`} atStart />}
        </div>
      )}
    </main>
  );
}

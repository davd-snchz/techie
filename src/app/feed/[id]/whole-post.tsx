'use client';

import { useTranslations } from 'next-intl';
import type { Post } from '@/operations/feed';
import { datesOf } from '@/rules/next-date';
import { BackLink } from '../../ui/back-link';
import { Dates, Fact, Facts } from '../../ui/facts';
import { Icon } from '../../ui/icons';
import { TimeLeft } from '../../ui/time-left';
import { domainOf, writtenByPeople } from '../../ui/web-link';
import { Byline, PostShape } from '../post-words';
import { UpvoteButton, UpvoteProblem, useUpvote } from '../upvote';
import { standingFor, useViewer } from '../viewer';
import { OwnPost } from './own-post';
import styles from './whole-post.module.css';

/** All that a Post says. What depends on the zone of a visitor is written by their browser. */
export function WholePost({ post, now, timeZone }: { post: Post; now: Date; timeZone: string | null }) {
  const t = useTranslations('Post');
  const words = useTranslations('Opportunity');
  const viewer = useViewer(now, timeZone);
  const stands = viewer && standingFor(post, viewer);
  const upvote = useUpvote(post);
  const button = { post, upvote, hasAccount: !!timeZone, passed: stands?.is === 'passed' };
  const { title, category, mode, place, description, link } = post;

  return (
    <main className={styles.post}>
      {/* Once it has passed, its author only finds it among theirs. */}
      {post.mine && stands?.is === 'passed' ? (
        <BackLink href="/feed/mine">{t('mine')}</BackLink>
      ) : (
        <BackLink href="/feed">{t('back')}</BackLink>
      )}
      {stands?.is === 'passed' && (
        <p className={styles.passed}>
          <Icon name="date" />
          <span>
            {t('passed')}
            {post.mine && ` ${t('comesBack')}`}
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
          <Dates dates={datesOf({ ...post, status: 'pending' }, viewer.now, viewer.timeZone)} />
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
        <OwnPost post={post} />
      ) : (
        <div className={styles.foot}>
          <UpvoteButton {...button} flat />
        </div>
      )}
    </main>
  );
}

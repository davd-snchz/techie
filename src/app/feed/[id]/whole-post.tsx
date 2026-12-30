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
import { PostMore } from '../report/more';
import { ReportedNotice } from '../report/notice';
import { standingFor, useViewer } from '../viewer';
import { OwnPost } from './own-post';
import styles from './whole-post.module.css';

type Props = {
  post: Post;
  now: Date;
  timeZone: string | null;
  /** Whether whoever looks has reported it, and whether they have just done so. */
  reported: boolean;
  justReported: boolean;
};

/** All that a Post says. What depends on the zone of a visitor is written by their browser. */
export function WholePost({ post, now, timeZone, reported, justReported }: Props) {
  const t = useTranslations('Post');
  const words = useTranslations('Opportunity');
  const viewer = useViewer(now, timeZone);
  const stands = viewer && standingFor(post, viewer);
  const { title, category, mode, place, description, link } = post;

  return (
    <main className={styles.post}>
      {/* Once it has passed, its author only finds it among theirs. */}
      {post.mine && stands?.is === 'passed' ? (
        <BackLink href="/feed/mine">{t('mine')}</BackLink>
      ) : (
        <BackLink href="/feed">{t('back')}</BackLink>
      )}
      {reported && justReported && <ReportedNotice />}
      {stands?.is === 'passed' && (
        <p className={styles.passed}>
          <Icon name="date" />
          <span>
            {t('passed')}
            {post.mine && ` ${t('comesBack')}`}
          </span>
        </p>
      )}
      <header>
        <h1>{title}</h1>
        <Byline post={post} viewer={viewer} />
      </header>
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
      {post.mine ? <OwnPost post={post} /> : <PostMore reported={reported} report={`/feed/${post.id}/report`} atStart />}
    </main>
  );
}

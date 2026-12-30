'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { Post } from '@/operations/feed';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';
import { exactDate, PassedInWords, TimeLeftInWords } from '../../ui/time-left';
import { Byline } from '../post-words';
import { standingFor, type Viewer } from '../viewer';
import styles from './page.module.css';

/** Posts of whoever looks, each one with the way to correct it, unless they are blocked. */
export function MyPostList({ posts, viewer, canEdit = true }: { posts: Post[]; viewer: Viewer; canEdit?: boolean }) {
  const t = useTranslations('MyPosts');
  const language = useLocale();
  return (
    <ul>
      {posts.map((post) => {
        const stands = standingFor(post, viewer);
        return (
          <li key={post.id}>
            <div className={styles.words}>
              <h3>
                <Link id={`post-${post.id}`} href={`/feed/${post.id}`} prefetch={false}>
                  {post.title}
                </Link>
              </h3>
              <p className={styles.when}>
                {stands.is === 'ahead' ? (
                  <span className={stands.next.urgent ? styles.urgent : undefined}>
                    <TimeLeftInWords date={stands.next} />
                  </span>
                ) : (
                  <PassedInWords last={stands.last} />
                )}{' '}
                <span className={styles.date}>{exactDate(stands.is === 'ahead' ? stands.next : stands.last, language)}</span>
              </p>
              <Byline post={post} viewer={viewer} />
              <p className={styles.upvotes}>{t('upvotes', { upvotes: post.upvotes })}</p>
            </div>
            {canEdit && (
              <ButtonLink href={`/feed/${post.id}/edit`} prefetch={false} aria-describedby={`post-${post.id}`}>
                <Icon name="edit" />
                {t('edit')}
              </ButtonLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

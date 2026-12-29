'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Post } from '@/operations/feed';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';
import { PassedInWords, TimeLeftInWords } from '../../ui/time-left';
import { Byline } from '../post-words';
import { standingFor, type Viewer } from '../viewer';
import styles from './page.module.css';

/** Posts of whoever looks, each one with the way to correct it. */
export function MyPostList({ posts, viewer }: { posts: Post[]; viewer: Viewer }) {
  const t = useTranslations('MyPosts');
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
              {stands.is === 'ahead' ? (
                <p className={stands.next.urgent ? styles.urgent : undefined}>
                  <TimeLeftInWords date={stands.next} />
                </p>
              ) : (
                <p>
                  <PassedInWords last={stands.last} />
                </p>
              )}
              <Byline post={post} viewer={viewer} />
            </div>
            <ButtonLink href={`/feed/${post.id}/edit`} prefetch={false} aria-describedby={`post-${post.id}`}>
              <Icon name="edit" />
              {t('edit')}
            </ButtonLink>
          </li>
        );
      })}
    </ul>
  );
}

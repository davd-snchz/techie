import { useTranslations } from 'next-intl';
import type { Post } from '@/operations/feed';
import { eventLasts } from '@/rules/branches';
import type { DateSeen } from '@/rules/next-date';
import { BranchShape } from '../(timeline)/branch-shape';
import { Icon } from '../ui/icons';
import { WebLink } from '../ui/web-link';
import styles from './post-words.module.css';
import { useDayOf, type Viewer } from './viewer';

/** Its author, by their Public Name, the day it was published and, if it was, the last one it was edited. */
export function Byline({ post, viewer }: { post: Post; viewer: Viewer | null }) {
  const t = useTranslations('Post');
  const dayOf = useDayOf();
  return (
    <p className={styles.byline}>
      {post.author}
      {viewer && ` · ${dayOf(post.publishedAt, viewer)}`}
      {viewer && post.editedAt && ` · ${t('editedOn', { day: dayOf(post.editedAt, viewer) })}`}
    </p>
  );
}

/** Its blade or its burst. */
export function PostShape({ post, next, viewer }: { post: Post; next: DateSeen; viewer: Viewer }) {
  const lasts = next.name === 'starts' && eventLasts(post, viewer.now, viewer.timeZone);
  return <BranchShape branch={{ date: next, isNext: true, begun: false, lasts }} applied={false} />;
}

/** What it is about, where it takes place and the domain of its link, in one line. */
export function PostFacts({ post: { category, mode, place, link } }: { post: Post }) {
  const t = useTranslations('Feed');
  const words = useTranslations('Opportunity');
  const online = mode === 'online';
  return (
    <p className={styles.facts}>
      {category && (
        <span>
          <Icon name={category} />
          {words(`categories.${category}`)}
        </span>
      )}{' '}
      {(place || online) && (
        <span>
          <Icon name={online ? 'online' : 'place'} />
          {place ?? words('modes.online')}
        </span>
      )}{' '}
      <span>
        <Icon name={link ? 'open' : 'unlinked'} />
        {link ? <WebLink href={link} /> : t('noLink')}
      </span>
    </p>
  );
}

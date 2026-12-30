import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { myPosts, type Post } from '@/operations/feed';
import { notices, type Notice } from '@/operations/reports';
import { isAhead } from '@/rules/post';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { BackLink } from '../../ui/back-link';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';
import type { Viewer } from '../viewer';
import { MyPostList } from './list';
import { Notices } from './notices';
import styles from './page.module.css';

/** All that a person has published, in the Feed or no longer. */
export default async function MyPostsPage() {
  const person = await personOrSignIn();
  const [posts, told] = await Promise.all([myPosts(appDatabase(), person), notices(appDatabase(), person)]);
  return <MyPosts posts={posts} notices={told} viewer={{ now: now(), timeZone: person.timeZone }} />;
}

function MyPosts({ posts, notices, viewer }: { posts: Post[]; notices: Notice[]; viewer: Viewer }) {
  const t = useTranslations('MyPosts');
  const { ahead = [], passed = [] } = Object.groupBy(posts, (post) => (isAhead(post, viewer.now, viewer.timeZone) ? 'ahead' : 'passed'));
  return (
    <Shell at="feed">
      <main className={styles.mine}>
        <BackLink href="/feed">{t('feed')}</BackLink>
        <h1>{t('title')}</h1>
        <Notices notices={notices} />
        {posts.length === 0 && (
          <div className={styles.none}>
            {/* It would not be true right under the title of one that was deleted. */}
            {notices.length === 0 && <p>{t('none')}</p>}
            <ButtonLink main href="/feed/publish">
              <Icon name="feed" />
              {t('publish')}
            </ButtonLink>
          </div>
        )}
        {ahead.length > 0 && (
          <section>
            <h2>{t('ahead')}</h2>
            <MyPostList posts={ahead} viewer={viewer} />
          </section>
        )}
        {passed.length > 0 && (
          <section>
            <h2>{t('passed')}</h2>
            <p className={styles.note}>{t('comeBack')}</p>
            <MyPostList posts={passed} viewer={viewer} />
          </section>
        )}
      </main>
    </Shell>
  );
}

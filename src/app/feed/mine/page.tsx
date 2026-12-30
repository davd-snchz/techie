import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { seesBlockNotice } from '@/operations/block';
import { myPosts, type Post } from '@/operations/feed';
import { notices, type Notice } from '@/operations/reports';
import { isAhead } from '@/rules/post';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { BackLink } from '../../ui/back-link';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';
import { amBlocked } from '../own-block';
import type { Viewer } from '../viewer';
import { MyPostList } from './list';
import { BlockNotice, Notices } from './notices';
import styles from './page.module.css';

/** All that a person has published, in the Feed or no longer. */
export default async function MyPostsPage() {
  const person = await personOrSignIn();
  const [posts, told, blocked, tellBlock] = await Promise.all([
    myPosts(appDatabase(), person),
    notices(appDatabase(), person),
    amBlocked(),
    seesBlockNotice(appDatabase(), person),
  ]);
  return <MyPosts posts={posts} notices={told} blocked={blocked} tellBlock={tellBlock} viewer={{ now: now(), timeZone: person.timeZone }} />;
}

type Props = {
  posts: Post[];
  notices: Notice[];
  blocked: boolean;
  /** Whether they have not closed the notice about it. */
  tellBlock: boolean;
  viewer: Viewer;
};

function MyPosts({ posts, notices, blocked, tellBlock, viewer }: Props) {
  const t = useTranslations('MyPosts');
  const { hidden = [], ahead = [], passed = [] } = Object.groupBy(posts, (post) =>
    blocked ? 'hidden' : isAhead(post, viewer.now, viewer.timeZone) ? 'ahead' : 'passed',
  );
  return (
    <Shell at="feed">
      <main className={styles.mine}>
        <BackLink href="/feed">{t('feed')}</BackLink>
        <h1>{t('title')}</h1>
        {tellBlock && <BlockNotice />}
        <Notices notices={notices} />
        {posts.length === 0 && blocked && !tellBlock && <p>{t('blocked')}</p>}
        {posts.length === 0 && !blocked && (
          <div className={styles.none}>
            {/* It would not be true right under the title of one that was deleted. */}
            {notices.length === 0 && <p>{t('none')}</p>}
            <ButtonLink main href="/feed/publish">
              <Icon name="feed" />
              {t('publish')}
            </ButtonLink>
          </div>
        )}
        {hidden.length > 0 && (
          <section>
            <h2>{t('hidden')}</h2>
            <p className={styles.note}>{t('onlyYou')}</p>
            <MyPostList posts={hidden} viewer={viewer} canEdit={false} />
          </section>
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

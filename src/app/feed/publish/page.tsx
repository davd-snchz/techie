import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { publishable, type Publishable } from '@/operations/feed';
import { standingOfPost } from '@/rules/post';
import { personOrSignIn } from '../../person';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';
import { Layer } from '../../ui/layer';
import { TimeLeftInWords } from '../../ui/time-left';
import { FeedView } from '../feed-view';
import { amBlocked } from '../own-block';
import styles from './page.module.css';
import { CannotBePublished } from './preview';

/** Which Opportunity to publish. With none to choose, it goes on to write one. */
export default async function PublishPage() {
  const person = await personOrSignIn();
  if (await amBlocked()) {
    return (
      <>
        <FeedView />
        <CannotBePublished under="/feed" why="blocked" />
      </>
    );
  }
  const moment = now();
  const own = await publishable(appDatabase(), person, moment);
  if (own.every(({ postId, original }) => postId || original)) redirect('/feed/publish/new');
  return (
    <>
      <FeedView />
      <ChooseOpportunity own={own} now={moment} timeZone={person.timeZone} />
    </>
  );
}

function ChooseOpportunity({ own, now, timeZone }: { own: Publishable[]; now: Date; timeZone: string }) {
  const t = useTranslations('Publish');
  const words = useTranslations('Opportunity');
  return (
    <Layer title={t('choose')} under="/feed">
      <div className={styles.choose}>
        <ul>
          {own.map(({ id, postId, original, title, status, ...dates }) => {
            const existing = postId ?? original?.id;
            const stands = standingOfPost(dates, now, timeZone, status);
            return (
              <li key={id}>
                <div>
                  <h3 id={`choose-${id}`}>{title}</h3>
                  {stands.is === 'ahead' && (
                    <p className={stands.next.urgent ? styles.urgent : undefined}>
                      <TimeLeftInWords date={stands.next} />
                    </p>
                  )}
                  {!postId && original?.hidden && <p className={styles.note}>{t('copy')}</p>}
                </div>
                {(postId || !original?.hidden) && (
                  <ButtonLink href={existing ? `/feed/${existing}` : `/feed/publish/${id}`} scroll={!!existing} aria-describedby={`choose-${id}`}>
                    {existing ? words(postId ? 'seeYourPost' : 'seeThePost') : t('chooseThis')}
                  </ButtonLink>
                )}
              </li>
            );
          })}
        </ul>
        <div>
          <ButtonLink href="/feed/publish/new" scroll={false}>
            <Icon name="add" />
            {t('writeOne')}
          </ButtonLink>
        </div>
        <p className={styles.note}>{t('savedToo')}</p>
      </div>
    </Layer>
  );
}

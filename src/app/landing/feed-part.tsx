'use client';

import { useLocale, useTranslations } from 'next-intl';
import { exampleOpportunities, type ExampleOpportunity } from '@/rules/example';
import { standingOfPost } from '@/rules/post';
import { BranchShape } from '../(timeline)/branch-shape';
import { useBrowserTimeZone } from '../browser-time-zone';
import { exactDate, TimeLeftInWords } from '../ui/time-left';
import styles from './feed-part.module.css';

/** Where it is taken to be until the browser says its zone. Only the dates may change then, by a day. */
const untilKnown = 'Europe/Madrid';

/** Those of the example that say each thing a Post can count to, and none in red: that one is in the Timeline above. */
const shown: ExampleOpportunity['id'][] = ['talk', 'grant', 'internship'];

/**
 * What the Feed is for, with Posts that are invented. The real ones never come here: nobody reviews what people
 * write before it is published, and this is the first thing that is read of Techie. They have no author and no
 * Upvotes, so as not to make up people.
 */
export function FeedPart({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const timeZone = useBrowserTimeZone() ?? untilKnown;
  const moment = new Date(now);
  const examples = exampleOpportunities(moment, timeZone);

  return (
    <section className={styles.feed} aria-labelledby="feed-part">
      <div className={styles.words}>
        <h2 id="feed-part">{t('feed.title')}</h2>
        <p>{t('feed.publish')}</p>
      </div>
      <div className={styles.example}>
        <p className={styles.note}>{t('example')}</p>
        <ul>
          {shown.map((id) => {
            const stands = standingOfPost(examples.find((one) => one.id === id)!, moment, timeZone);
            if (stands.is !== 'ahead') return null;
            return (
              <li key={id}>
                <h3>{t(`examples.${id}.title`)}</h3>
                <p>
                  <strong>
                    <TimeLeftInWords date={stands.next} />
                  </strong>{' '}
                  <span className={styles.date}>{exactDate(stands.next, language)}</span>
                </p>
                <BranchShape branch={{ date: stands.next, isNext: true, begun: false, lasts: false }} applied={false} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

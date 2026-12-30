'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ExampleOpportunity } from '@/rules/example';
import { BranchShape } from '../(timeline)/branch-shape';
import { exactDate, TimeLeftInWords } from '../ui/time-left';
import styles from './feed-part.module.css';
import shared from './part.module.css';
import { useExample } from './use-example';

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
  const posts = useExample(now).ahead.filter(({ opportunity }) => shown.includes(opportunity.id));

  return (
    <section className={shared.part} aria-labelledby="feed-part">
      <div className={shared.words}>
        <h2 id="feed-part">{t('feed.title')}</h2>
        <p>{t('feed.publish')}</p>
      </div>
      <div className={styles.example}>
        <p className={shared.note}>{t('example')}</p>
        <ul>
          {posts.map(({ opportunity: { id, title }, next }) => (
            <li key={id}>
              <h3 className={shared.lead}>{title}</h3>
              <p>
                <strong>
                  <TimeLeftInWords date={next} />
                </strong>{' '}
                <span className={shared.date}>{exactDate(next, language)}</span>
              </p>
              <BranchShape branch={{ date: next, isNext: true, begun: false, lasts: false }} applied={false} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

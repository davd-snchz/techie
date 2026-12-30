'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ExampleOpportunity } from '@/rules/example';
import { BranchShape } from '../(timeline)/branch-shape';
import { exactDate, TimeLeftInWords } from '../ui/time-left';
import styles from './ai-part.module.css';
import shared from './part.module.css';
import { useExample } from './use-example';

/** The scholarship of the example, which is in the Timeline above, also on a phone, and is not red. */
const sent: ExampleOpportunity['id'] = 'grant';

/**
 * What an AI is for: a screenshot, a message and the Opportunity in the Timeline. The drawing is made of words, so
 * whoever does not see it is told the same. It looks like no real page and like no assistant, and only the ones
 * that have been tried are named.
 */
export function AiPart({ now }: { now: string }) {
  const t = useTranslations('FirstPage');
  const language = useLocale();
  const { opportunity, next } = useExample(now).ahead.find((ahead) => ahead.opportunity.id === sent)!;
  const day = exactDate(next, language);

  return (
    <section className={shared.part} aria-labelledby="ai-part">
      <div className={shared.words}>
        <h2 id="ai-part">{t('yourAi.title')}</h2>
        <p>{t('yourAi.connect')}</p>
        <p>{t('yourAi.limits')}</p>
        <p className={styles.small}>{t('yourAi.small')}</p>
      </div>
      <div className={styles.example}>
        <p className={shared.note}>{t('example')}</p>
        <ol className={styles.steps}>
          <li>
            <p className={styles.label}>{t('yourAi.screenshot')}</p>{' '}
            <div className={styles.screenshot}>
              <span className={styles.lines} aria-hidden="true" />
              <p className={styles.name}>{opportunity.title}</p> <p>{opportunity.place}</p> <p className={styles.closes}>{t('yourAi.closes', { day })}</p>
              <span className={styles.lines} aria-hidden="true" />
            </div>
          </li>
          <li>
            <p className={styles.label}>{t('yourAi.message')}</p> <p className={styles.message}>{t('yourAi.add')}</p>
          </li>
          <li>
            <p className={styles.label}>{t('yourAi.timeline')}</p>{' '}
            <div className={styles.branch}>
              <BranchShape branch={{ date: next, isNext: true, begun: false, lasts: false }} applied={false} />
              <div>
                <p className={shared.lead}>
                  <TimeLeftInWords date={next} />
                </p>{' '}
                <p>{opportunity.title}</p> <p className={shared.date}>{day}</p>
              </div>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}

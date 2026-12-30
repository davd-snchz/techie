import { useTranslations } from 'next-intl';
import type { Surface } from '@/rules/day-or-night';
import styles from './example-galaxy.module.css';
import { WhenSeen } from './when-seen';

/** Where the link that skips it leads, whatever part of the landing comes next. */
const after = 'after-the-galaxy';

/** The real Galaxy with the same invented Opportunities. Its words are part of the page, and the rest comes when it is about to be seen. */
export function ExampleGalaxy({ now, surface }: { now: string; surface: Surface }) {
  const t = useTranslations('FirstPage');
  return (
    <section className={styles.galaxy} data-surface={surface} aria-labelledby="example-galaxy">
      <a className={styles.skip} href={`#${after}`}>
        {t('galaxy.skip')}
      </a>
      <div className={styles.words}>
        <h2 id="example-galaxy">{t('galaxy.title')}</h2>
        <p>{t('galaxy.stars')}</p>
        <p className={styles.note}>{t('example')}</p>
      </div>
      <WhenSeen className={styles.stage} now={now} />
      <div id={after} className={styles.after} tabIndex={-1} />
    </section>
  );
}

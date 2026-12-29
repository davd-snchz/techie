import { useLocale, useTranslations } from 'next-intl';
import { endOfDay, shortDay } from '@/rules/day';
import type { Standing } from '@/rules/next-date';
import styles from './time-left.module.css';

/** The very large count, always with its verb. There is only one in each view. */
export function TimeLeft({ standing }: { standing: Standing }) {
  const t = useTranslations('Opportunity');
  const language = useLocale();

  switch (standing.is) {
    case 'discarded':
      return <p className={styles.passed}>{t('discarded')}</p>;
    case 'passed': {
      const { name, day } = standing.last;
      return <p className={styles.passed}>{t(name === 'closes' ? 'closedOn' : 'endedOn', { day: shortDay(day, language) })}</p>;
    }
    case 'ahead': {
      const { name, daysLeft, time, urgent } = standing.next;
      return (
        <p className={`${styles.count} ${urgent ? styles.urgent : ''}`}>
          {t.rich(`left.${name}`, {
            days: daysLeft,
            time: time ?? endOfDay,
            number: (text) => <b>{text}</b>,
            word: (text) => <b className={styles.word}>{text}</b>,
          })}
        </p>
      );
    }
  }
}

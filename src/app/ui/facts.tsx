import { useLocale, useTranslations } from 'next-intl';
import { dayInWords, shortDay } from '@/rules/day';
import type { DateSeen } from '@/rules/next-date';
import type { TimedDate } from '@/rules/opportunity';
import { anywhereOnEarth, placeOf } from '@/rules/time-zone';
import styles from './facts.module.css';

/** What is known of an Opportunity or a Post, each thing with its name. */
export function Facts({ children }: { children: React.ReactNode }) {
  return <dl className={styles.list}>{children}</dl>;
}

export function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className={styles.fact}>{children}</dd>
    </div>
  );
}

/** Every date, as it is for whoever looks. */
export function Dates({ dates }: { dates: DateSeen[] }) {
  const t = useTranslations('Opportunity');
  const language = useLocale();
  return (
    <Facts>
      {dates.map(({ name, day, time, source, urgent }) => (
        <div key={name}>
          <dt>{t(name)}</dt>
          <dd className={styles.date}>
            <span className={urgent ? styles.urgent : undefined}>
              {dayInWords(day, language)}
              {time && `, ${time}`}
            </span>{' '}
            {source && <Source date={source} />}
          </dd>
        </div>
      ))}
    </Facts>
  );
}

/** The date as whoever announced it wrote it. */
function Source({ date: { date, time, timeZone } }: { date: TimedDate }) {
  const t = useTranslations('Opportunity');
  const day = shortDay(date, useLocale());
  return (
    <span className={styles.source}>
      {timeZone === anywhereOnEarth ? t('sourceAnywhere', { day, time }) : t('source', { day, time, place: placeOf(timeZone) })}
    </span>
  );
}

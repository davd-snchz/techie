import { useLocale, useTranslations } from 'next-intl';
import { dayInWords, endOfDay, shortDay } from '@/rules/day';
import type { Language } from '@/rules/language';
import type { DateSeen, Standing } from '@/rules/next-date';
import styles from './time-left.module.css';

/** The very large count, always with its verb. There is only one in each view. */
export function TimeLeft({ standing }: { standing: Standing }) {
  const t = useTranslations('Opportunity');

  switch (standing.is) {
    case 'discarded':
      return <p className={styles.passed}>{t('discarded')}</p>;
    case 'passed':
      return (
        <p className={styles.passed}>
          <PassedInWords last={standing.last} />
        </p>
      );
    case 'ahead': {
      const { urgent } = standing.next;
      return (
        <p className={`${styles.count} ${urgent ? styles.urgent : ''}`}>
          <TimeLeftInWords date={standing.next} number={(text) => <b>{text}</b>} word={(text) => <b className={styles.word}>{text}</b>} />
        </p>
      );
    }
  }
}

/** When something passed, with its verb: `Closed on 6 Mar`. The whole date is written nearby. */
export function PassedInWords({ last: { name, day } }: { last: DateSeen }) {
  const t = useTranslations('Opportunity');
  return t(name === 'closes' ? 'closedOn' : 'endedOn', { day: shortDay(day, useLocale()) });
}

type Look = (text: React.ReactNode) => React.ReactNode;

type WordsProps = {
  date: DateSeen;
  /** When it closes or ends something that has not begun, where "6 days left" or "Under way" would not be true. */
  notBegun?: boolean;
  /** How the number of days looks, and the word that replaces it when there are none, such as "today". */
  number?: Look;
  word?: Look;
};

/** How long is left until a date, always with its verb: `6 days left`, `Starts tomorrow`. */
export function TimeLeftInWords({ date: { name, daysLeft, time }, notBegun = false, number = plain, word = plain }: WordsProps) {
  const t = useTranslations('Opportunity');
  return t.rich(keyOf(name, notBegun), { days: daysLeft, time: time ?? endOfDay, number, word });
}

/** The same where only text fits, such as in the drawing of the Galaxy. */
export const timeLeftInText = (t: ReturnType<typeof useTranslations<'Opportunity'>>, { name, daysLeft, time }: DateSeen, notBegun = false): string =>
  t.markup(keyOf(name, notBegun), { days: daysLeft, time: time ?? endOfDay, number: (text) => text, word: (text) => text });

const keyOf = (name: DateSeen['name'], notBegun: boolean) =>
  notBegun && (name === 'closes' || name === 'ends') ? (`notBegun.${name}` as const) : (`left.${name}` as const);

const plain: Look = (text) => text;

/** What goes near the count: `Sat 6 Mar 2027`, with its time if it has one, both as they are for the person. */
export const exactDate = ({ day, time }: DateSeen, language: Language) => dayInWords(day, language) + (time ? `, ${time}` : '');

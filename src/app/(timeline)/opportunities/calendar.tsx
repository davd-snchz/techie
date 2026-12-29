'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dayLater, marksOn, monthLater, monthOf, sameDayLater, weeksOf, type Mark } from '@/rules/calendar';
import { fullDay, monthInWords, weekdays } from '@/rules/day';
import type { DateName, DateSeen } from '@/rules/next-date';
import choiceStyles from '../../ui/choice.module.css';
import { Icon } from '../../ui/icons';
import unseen from '../../ui/unseen.module.css';
import styles from './calendar.module.css';
import { usePhone } from './use-phone';

const dateNames: DateName[] = ['opens', 'closes', 'starts', 'ends'];

type Props = {
  dates: DateSeen[];
  today: string;
  /** The month it opens on, such as `2027-03`. */
  opensOn: string;
  /** Without it, the calendar is only read. */
  picking?: Picking;
};

export type Picking = {
  /** The date that is being picked. */
  name: DateName;
  onChoose: (name: DateName) => void;
  /** It is given `null` when the day it already had is pressed again. */
  onPick: (day: string | null) => void;
};

/** The dates of an Opportunity, drawn on two months, or on one on a phone. */
export function Calendar({ dates, today, opensOn, picking }: Props) {
  const t = useTranslations('Calendar');
  const calendar = useRef<HTMLDivElement>(null);
  const shown = usePhone() ? 1 : 2;
  const [first, setFirst] = useState(opensOn);
  /** The day the keyboard is on. */
  const [reached, setReached] = useState<string>();

  const picked = picking && dates.find(({ name }) => name === picking.name)?.day;
  const [followed, setFollowed] = useState(picked);
  if (picked !== followed) {
    setFollowed(picked);
    if (picked) bringToSight(picked);
  }

  function bringToSight(day: string) {
    const month = monthOf(day);
    if (month < first) setFirst(month);
    if (month > monthLater(first, shown - 1)) setFirst(monthLater(month, 1 - shown));
  }

  function move(event: React.KeyboardEvent, from: string) {
    const to = dayReached(event, from);
    if (!to) return;
    event.preventDefault();
    flushSync(() => {
      setReached(to);
      bringToSight(to);
    });
    calendar.current?.querySelector<HTMLElement>(`[data-day="${to}"]`)?.focus();
  }

  const months = Array.from({ length: shown }, (_, after) => monthLater(first, after));
  const grid = { dates, today, picking, picked, reached, onKeyDown: move };
  return (
    <div ref={calendar} className={styles.calendar} role="group" aria-label={t('label')}>
      {picking && <WhichDate picking={picking} />}
      <div className={styles.months}>
        <button type="button" className={styles.previous} aria-label={t('previous')} onClick={() => setFirst(monthLater(first, -1))}>
          <Icon name="previous" />
        </button>
        {months.map((month) => (
          <Month key={month} month={month} {...grid} />
        ))}
        <button type="button" className={styles.next} aria-label={t('next')} onClick={() => setFirst(monthLater(first, 1))}>
          <Icon name="next" />
        </button>
      </div>
      <p className={styles.key}>
        {(['window', 'closes', 'event'] as const).map((mark) => (
          <span key={mark}>
            <i className={classes(mark === 'closes' && dates.some(({ urgent }) => urgent) ? ['closes', 'urgent'] : [mark])} />
            {t(`key.${mark}`)}
          </span>
        ))}
      </p>
    </div>
  );
}

function WhichDate({ picking }: { picking: Picking }) {
  const t = useTranslations('Calendar');
  return (
    <div className={styles.which}>
      <p aria-live="polite">{t(`pick.${picking.name}`)}</p>
      <div className={`${choiceStyles.choice} ${styles.names}`} role="group" aria-label={t('which')}>
        {dateNames.map((name) => (
          <button
            key={name}
            type="button"
            className={`${choiceStyles.option} ${styles.name}`}
            aria-pressed={name === picking.name}
            onClick={() => picking.onChoose(name)}
          >
            {t(`names.${name}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

type MonthProps = Pick<Props, 'dates' | 'today' | 'picking'> & {
  month: string;
  picked: string | undefined;
  reached: string | undefined;
  onKeyDown: (event: React.KeyboardEvent, day: string) => void;
};

function Month({ month, dates, today, picking, picked, reached, onKeyDown }: MonthProps) {
  const t = useTranslations('Calendar');
  const language = useLocale();
  const id = useId();
  // One day of each month is reached with the tabulator, and the rest from it with the arrows.
  const entrance = [reached, picked, today].find((day) => day && monthOf(day) === month) ?? `${month}-01`;

  function cell(day: string) {
    const marks = marksOn(day, dates, today);
    const number = <span className={styles.number}>{Number(day.slice(8))}</span>;
    const words = wordsFor(marks).map((mark) => t(`marks.${mark}`));
    const look = classes([...marks, day === today && 'today', day < today && 'gone']);
    const isToday = day === today ? 'date' : undefined;

    if (!picking) {
      return (
        <td key={day} className={look} aria-current={isToday}>
          {number}
          {words.length > 0 && <span className={unseen.unseen}>{words.join(', ')}</span>}
        </td>
      );
    }
    return (
      <td key={day} role="gridcell" className={look} aria-selected={day === picked}>
        <button
          type="button"
          data-day={day}
          tabIndex={day === entrance ? 0 : -1}
          aria-label={[fullDay(day, language), ...words].join(', ')}
          aria-current={isToday}
          onClick={() => picking.onPick(day === picked ? null : day)}
          onKeyDown={(event) => onKeyDown(event, day)}
        >
          {number}
        </button>
      </td>
    );
  }

  return (
    <div className={styles.month}>
      <p id={id} className={styles.title} aria-live="polite">
        {monthInWords(month, language)}
      </p>
      <table role={picking && 'grid'} aria-labelledby={id}>
        <thead>
          <tr>
            {weekdays(language).map(({ letter, name }) => (
              <th key={name} scope="col">
                <span aria-hidden="true">{letter}</span>
                <span className={unseen.unseen}>{name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(month).map((week, row) => (
            <tr key={row}>{week.map((day, column) => (day ? cell(day) : <td key={column} />))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The day that a key leads to from another. */
function dayReached({ key, shiftKey }: React.KeyboardEvent, from: string): string | undefined {
  const weekday = (new Date(`${from}T00:00Z`).getUTCDay() + 6) % 7;
  switch (key) {
    case 'ArrowLeft':
      return dayLater(from, -1);
    case 'ArrowRight':
      return dayLater(from, 1);
    case 'ArrowUp':
      return dayLater(from, -7);
    case 'ArrowDown':
      return dayLater(from, 7);
    case 'Home':
      return dayLater(from, -weekday);
    case 'End':
      return dayLater(from, 6 - weekday);
    case 'PageUp':
      return sameDayLater(from, shiftKey ? -12 : -1);
    case 'PageDown':
      return sameDayLater(from, shiftKey ? 12 : 1);
  }
}

/** What is said of a day: its dates by their name, or the part it is in the middle of. */
function wordsFor(marks: Mark[]) {
  const has = (mark: Mark) => marks.includes(mark);
  return marks.filter((mark) => {
    if (mark === 'window') return !has('opens') && !has('closes');
    if (mark === 'event') return !has('starts') && !has('ends');
    return mark !== 'urgent';
  }) as Exclude<Mark, 'urgent'>[];
}

const classes = (names: (Mark | 'today' | 'gone' | false)[]) => names.map((name) => name && styles[name]).filter(Boolean).join(' ');

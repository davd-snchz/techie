'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dayInWords } from '@/rules/day';
import { convert, readDate } from '@/rules/exact-date';
import type { DateName } from '@/rules/next-date';
import type { DraftDate, Problem } from '@/rules/opportunity';
import { Field, type FieldWarning } from '../../ui/field';
import { Select } from '../../ui/select';
import unseen from '../../ui/unseen.module.css';
import styles from './date-field.module.css';
import type { Fields } from './draft';

type Props = {
  name: DateName;
  /** What is in the form at the start or, once it has been sent, what it had then. */
  start: Fields;
  /** What it says now, as far as it is known. */
  written: DraftDate | null;
  problems: Problem[];
  warnings: FieldWarning[];
  /** The one of the account. */
  timeZone: string;
  /** The options of every zone. */
  timeZones: React.ReactNode;
  onFocus: () => void;
  onTimeRemoved: (form: HTMLFormElement) => void;
};

/** A date, and only if it is asked for, its time and its zone. */
export function DateField({ name, start, written, problems, warnings, timeZone, timeZones, onFocus, onTimeRemoved }: Props) {
  const t = useTranslations('OpportunityForm');
  const words = useLocale();
  const [timed, setTimed] = useState(start(`${name}Time`) !== undefined);
  const time = useRef<HTMLDivElement>(null);

  const saying = (...codes: Problem['code'][]) => {
    const problem = problems.find(({ code }) => codes.includes(code));
    return problem && t(`problems.${problem.code}`);
  };
  const ofTheDate = problems.map(({ code }) => code).filter((code) => code !== 'not-a-time' && code !== 'not-a-time-zone');

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const { form } = event.currentTarget;
    flushSync(() => setTimed(!timed));
    if (timed && form) onTimeRemoved(form);
    if (!timed) time.current?.querySelector('input')?.focus();
  }

  const read = written && timed ? readDate(written, timeZone) : null;
  const converted = read && !Array.isArray(read) ? convert(read, timeZone) : null;

  return (
    <div className={styles.date} onFocus={onFocus}>
      <Field
        name={name}
        type="date"
        label={t(name)}
        defaultValue={start(name)}
        problem={saying(...ofTheDate)}
        warnings={warnings}
        className={styles.mono}
      />
      {timed && (
        <div ref={time} className={styles.time} role="group" aria-label={t('timeOf', { date: t(name) })}>
          <Field
            name={`${name}Time`}
            type="time"
            label={t('time')}
            defaultValue={start(`${name}Time`)}
            problem={saying('not-a-time')}
            className={styles.mono}
          />
          {/* With a `key`, because after sending a form a select goes back to the option it was born with. */}
          <Select
            key={start(`${name}TimeZone`)}
            name={`${name}TimeZone`}
            label={t('timeZone')}
            defaultValue={start(`${name}TimeZone`) ?? timeZone}
            problem={saying('not-a-time-zone')}
          >
            {timeZones}
          </Select>
          <p role="status" className={styles.converted}>
            {converted?.source && t('forYou', { day: dayInWords(converted.day, words), time: converted.time ?? '' })}
          </p>
        </div>
      )}
      <button type="button" className={styles.toggle} onClick={toggle}>
        {t(timed ? 'removeTime' : 'addTime')} <span className={unseen.unseen}>({t(name)})</span>
      </button>
    </div>
  );
}

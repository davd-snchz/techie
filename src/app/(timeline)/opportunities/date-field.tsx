'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dayInWords } from '@/rules/day';
import { convert, readDate } from '@/rules/exact-date';
import type { Problem } from '@/rules/opportunity';
import { Field } from '../../ui/field';
import { Select } from '../../ui/select';
import styles from './date-field.module.css';
import { dateIn, type DateField as Name } from './draft';

type Props = {
  name: Name;
  /** What was in the form when it was last sent. */
  written: FormData | undefined;
  problems: Problem[];
  /** The one of the account. */
  timeZone: string;
  /** The options of every zone. */
  timeZones: React.ReactNode;
  onTimeRemoved: (form: HTMLFormElement) => void;
};

/** A date, and only if it is asked for, its time and its zone. */
export function DateField({ name, written, problems, timeZone, timeZones, onTimeRemoved }: Props) {
  const t = useTranslations('OpportunityForm');
  const words = useLocale();
  const [date, setDate] = useState(() => (written ? dateIn(written, name) : null));
  const [timed, setTimed] = useState(date?.time !== undefined);
  const time = useRef<HTMLDivElement>(null);

  const given = (field: string) => {
    const value = written?.get(field);
    return typeof value === 'string' ? value : undefined;
  };
  const saying = (...codes: Problem['code'][]) => {
    const problem = problems.find(({ code }) => codes.includes(code));
    return problem && t(`problems.${problem.code}`);
  };
  const ofTheDate = problems.map(({ code }) => code).filter((code) => code !== 'not-a-time' && code !== 'not-a-time-zone');

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const { form } = event.currentTarget;
    flushSync(() => setTimed(!timed));
    if (!form) return;
    setDate(dateIn(new FormData(form), name));
    if (timed) onTimeRemoved(form);
    else time.current?.querySelector('input')?.focus();
  }

  const read = date && timed ? readDate(date, timeZone) : null;
  const converted = read && !Array.isArray(read) ? convert(read, timeZone) : null;

  return (
    <div
      className={styles.date}
      onChange={(event) => {
        const { form } = event.target as unknown as HTMLInputElement;
        if (form) setDate(dateIn(new FormData(form), name));
      }}
    >
      <Field name={name} type="date" label={t(name)} defaultValue={given(name)} problem={saying(...ofTheDate)} className={styles.mono} />
      {timed && (
        <div ref={time} className={styles.time} role="group" aria-label={t('timeOf', { date: t(name) })}>
          <Field
            name={`${name}Time`}
            type="time"
            label={t('time')}
            defaultValue={given(`${name}Time`)}
            problem={saying('not-a-time')}
            className={styles.mono}
          />
          {/* With a `key`, because after sending a form a select goes back to the option it was born with. */}
          <Select
            key={given(`${name}TimeZone`)}
            name={`${name}TimeZone`}
            label={t('timeZone')}
            defaultValue={given(`${name}TimeZone`) ?? timeZone}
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
        {t(timed ? 'removeTime' : 'addTime')} <span className={styles.unseen}>({t(name)})</span>
      </button>
    </div>
  );
}

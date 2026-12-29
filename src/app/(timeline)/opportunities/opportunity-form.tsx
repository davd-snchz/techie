'use client';

import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useActionState, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { monthOf, monthToOpen } from '@/rules/calendar';
import { calendarDay } from '@/rules/day';
import { datesWritten, type DateName } from '@/rules/next-date';
import {
  categories,
  descriptionLength,
  modes,
  readOpportunity,
  type OpportunityContent,
  type OpportunityDraft,
  type Problem,
  type Status,
} from '@/rules/opportunity';
import type { Comparable } from '@/rules/possible-duplicate';
import { warningsAbout, type Warning } from '@/rules/warnings';
import { Button } from '../../ui/button';
import { Field, LongField, Problem as Notice, type FieldWarning } from '../../ui/field';
import { Icon, type IconName } from '../../ui/icons';
import { Options } from '../../ui/options';
import beside from './beside-calendar.module.css';
import { Calendar } from './calendar';
import { draftIn, fieldsOf, unfinished } from './draft';
import styles from './opportunity-form.module.css';

type FieldName = Exclude<Problem['field'], 'dates'> | 'place';
type Answer = { written: FormData; problems: Problem[] } | { written: FormData; failed: true };

/** Each date that is picked leads to the one that ends its part, if it is still empty. */
const nextToPick: Partial<Record<DateName, DateName>> = { opens: 'closes', starts: 'ends' };

type Props = {
  /** Saves it and leads elsewhere, or says what prevents it. */
  save: (form: FormData) => Promise<Problem[]>;
  /** What is in the form at the start, or nothing. */
  filledWith?: OpportunityContent;
  /** The Status it has or will have, which the calendar needs to know what is Urgent. */
  status?: Status;
  /** The moment and the time zone of the person, for the calendar. */
  now: Date;
  timeZone: string;
  /** What the person already has, if this is going to be one more, to say if it seems to be there. */
  others?: Comparable[];
  intro?: string;
  button?: 'add' | 'save';
};

export function OpportunityForm({ save, filledWith, status = 'pending', now, timeZone, others, intro, button = 'add' }: Props) {
  const t = useTranslations('OpportunityForm');
  const names = useTranslations('Opportunity');
  const id = useId();
  const [answer, action] = useActionState(savingWith(save), null);
  /** What is wrong as the form is now. There is nothing until the person tries to save. */
  const [found, setFound] = useState<Problem[]>();
  const problems = found ?? (answer && 'problems' in answer ? answer.problems : []);
  const start = filledWith && fieldsOf(filledWith);
  const form = useRef<HTMLFormElement>(null);
  /** What the calendar draws. The fields keep what was written. */
  const [draft, setDraft] = useState<OpportunityDraft>(() => filledWith ?? draftIn(new FormData()));
  const [picking, setPicking] = useState<DateName>(filledWith && !filledWith.applicationWindow ? 'starts' : 'closes');
  const today = calendarDay(now, timeZone);
  const datesMissing = problems.some(({ field }) => field === 'dates');

  function trySaving(event: React.SubmitEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const [first, ...others] = problemsIn(form);
    // Written before moving to the field, so that it is read together with it.
    flushSync(() => setFound(first ? [first, ...others] : []));
    if (!first) return;
    event.preventDefault();
    const field = fieldOf(form, first.field === 'dates' ? 'closes' : first.field);
    field?.closest('details')?.setAttribute('open', '');
    field?.focus();
  }

  function read(form: HTMLFormElement) {
    setDraft(draftIn(new FormData(form)));
    if (found) setFound(problemsIn(form));
  }

  function pick(day: string | null) {
    const field = form.current && fieldOf(form.current, picking);
    if (!form.current || !field) return;
    const wasEmpty = !field.value;
    field.value = day ?? '';
    read(form.current);
    const next = nextToPick[picking];
    if (wasEmpty && next && !fieldOf(form.current, next)?.value) setPicking(next);
  }

  /** Moves some dates to other days, and goes to the one that the warning was about. */
  function move(days: Partial<Record<DateName, string>>, about: DateName) {
    if (!form.current) return;
    for (const [name, day] of Object.entries(days)) {
      const field = fieldOf(form.current, name as DateName);
      if (field) field.value = day;
    }
    read(form.current);
    fieldOf(form.current, about)?.focus();
  }

  const warnings = warningsAbout({ ...draft, status }, { others, now, timeZone });
  const warningsOf = (name: Warning['field']) =>
    warnings.filter((warning) => warning.field === name).map((warning) => inWords(warning));

  function inWords(warning: Warning): FieldWarning {
    switch (warning.code) {
      case 'date-passed': {
        const { field, moved } = warning;
        const [from, to] = [yearOf(written(field)), yearOf(moved[field])];
        return {
          words: t('warnings.date-passed'),
          help: (
            <button type="button" onClick={() => move(moved, field)}>
              {Object.keys(moved).length > 1 ? t('warnings.moveBoth', { years: to - from }) : t('warnings.moveIt', { year: String(to) })}
            </button>
          ),
        };
      }
      case 'closes-after-start':
        return { words: t('warnings.closes-after-start') };
      case 'far-away':
        return { words: t('warnings.far-away', { year: String(yearOf(written(warning.field))) }) };
      case 'possible-duplicate': {
        const { id, title, status } = warning.other;
        return {
          words: t(`warnings.same-${warning.field}`, { title, status }),
          // Apart, because leaving the form would lose what is written in it.
          help: (
            <a href={`/opportunities/${id}`} target="_blank" aria-label={t('warnings.seeApart')}>
              {t('warnings.see')}
              <Icon name="open" />
            </a>
          ),
        };
      }
    }
  }

  const written = (name: DateName) => (name === 'opens' || name === 'closes' ? draft.applicationWindow?.[name] : draft.event?.[name])?.date;

  const field = (name: FieldName) => {
    const problem = problems.find((one) => one.field === name);
    const written = answer?.written.get(name);
    return {
      name,
      label: t(name),
      defaultValue: typeof written === 'string' ? written : start?.[name],
      problem: problem && t(`problems.${problem.code}`),
    };
  };
  const date = (name: DateName) => <Field {...field(name)} warnings={warningsOf(name)} type="date" className={styles.date} onFocus={() => setPicking(name)} />;
  const options = (name: 'category' | 'mode', given: { value: string; words: string; icon?: IconName }[]) => {
    const { label, defaultValue = '' } = field(name);
    return <Options label={label} name={name} options={[{ value: '', words: t('notSet') }, ...given]} chosen={defaultValue} />;
  };

  return (
    <form
      ref={form}
      action={action}
      className={beside.both}
      noValidate
      onSubmit={trySaving}
      onChange={(event) => read(event.currentTarget)}
    >
      {intro && <p>{intro}</p>}
      <Field {...field('title')} warnings={warningsOf('title')} autoComplete="off" autoFocus />
      <div className={styles.dates} role="group" aria-describedby={datesMissing ? `${id}-dates` : `${id}-enough`}>
        {datesMissing ? (
          <Notice id={`${id}-dates`}>{t('problems.dates-missing')}</Notice>
        ) : (
          <p id={`${id}-enough`} className={styles.note}>
            {t('oneDateIsEnough')}
          </p>
        )}
        <fieldset>
          <legend>{t('applicationWindow')}</legend>
          {date('opens')}
          {date('closes')}
        </fieldset>
        <fieldset>
          <legend>{t('event')}</legend>
          {date('starts')}
          {date('ends')}
        </fieldset>
      </div>
      <div className={beside.calendar}>
        <Calendar
          dates={datesWritten({ ...draft, status }, now, timeZone)}
          today={today}
          opensOn={filledWith ? monthToOpen({ ...filledWith, status }, now, timeZone) : monthOf(today)}
          picking={{ name: picking, onChoose: setPicking, onPick: pick }}
        />
      </div>
      <details className={styles.more} open={!!filledWith}>
        <summary>
          <Icon name="next" />
          {t('moreDetails')}
        </summary>
        <div className={styles.facts}>
          <Field {...field('link')} warnings={warningsOf('link')} type="url" autoComplete="off" placeholder="https://" />
          {options('category', categories.map((value) => ({ value, words: names(`categories.${value}`), icon: value })))}
          {options('mode', modes.map((value) => ({ value, words: names(`modes.${value}`) })))}
          <Field {...field('place')} autoComplete="off" />
          <LongField {...field('description')} rows={5} note={t('upTo', { characters: descriptionLength })} />
        </div>
      </details>
      <div className={styles.end}>
        {problems.map(({ field, code }) => (
          <Notice key={field} quiet>
            {code === 'not-a-date' && `${t(field)}: `}
            {t(`problems.${code}`)}
          </Notice>
        ))}
        {answer && 'failed' in answer && problems.length === 0 && <Notice>{t('notSaved')}</Notice>}
        <Button main>{t(button)}</Button>
      </div>
    </form>
  );
}

/** Whatever goes wrong on the way, what was written stays in the form. */
function savingWith(save: Props['save']) {
  return async (_: Answer | null, written: FormData): Promise<Answer> => {
    try {
      return { written, problems: await save(written) };
    } catch (error) {
      unstable_rethrow(error);
      return { written, failed: true };
    }
  };
}

const yearOf = (day: string | undefined) => Number(day?.slice(0, 4));

function problemsIn(element: HTMLFormElement): Problem[] {
  const form = new FormData(element);
  // A date with only its day and month reaches the form as if nothing had been written.
  for (const name of ['opens', 'closes', 'starts', 'ends'] as const) {
    if (fieldOf(element, name)?.validity.badInput) form.set(name, unfinished);
  }
  const read = readOpportunity(draftIn(form));
  return read.is === 'wrong' ? read.problems : [];
}

function fieldOf(form: HTMLFormElement, name: FieldName): HTMLInputElement | HTMLTextAreaElement | null {
  const field = form.elements.namedItem(name);
  return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null;
}

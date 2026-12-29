'use client';

import { useTranslations } from 'next-intl';
import { unstable_rethrow } from 'next/navigation';
import { useActionState, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import { readOpportunity, type OpportunityContent, type Problem } from '@/rules/opportunity';
import { Button } from '../../ui/button';
import { Field, Problem as Notice } from '../../ui/field';
import { draftIn, fieldsOf, unfinished } from './draft';
import styles from './opportunity-form.module.css';

type FieldName = 'title' | 'opens' | 'closes' | 'starts' | 'ends';
type Answer = { written: FormData; problems: Problem[] } | { written: FormData; failed: true };

type Props = {
  /** Saves it and leads elsewhere, or says what prevents it. */
  save: (form: FormData) => Promise<Problem[]>;
  /** What is in the form at the start, or nothing. */
  filledWith?: OpportunityContent;
  intro?: string;
  button?: 'add' | 'save';
};

export function OpportunityForm({ save, filledWith, intro, button = 'add' }: Props) {
  const t = useTranslations('OpportunityForm');
  const id = useId();
  const [answer, action] = useActionState(savingWith(save), null);
  /** What is wrong as the form is now. There is nothing until the person tries to save. */
  const [found, setFound] = useState<Problem[]>();
  const problems = found ?? (answer && 'problems' in answer ? answer.problems : []);
  const start = filledWith && fieldsOf(filledWith);
  const datesMissing = problems.some(({ field }) => field === 'dates');

  function trySaving(event: React.SubmitEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const [first, ...others] = problemsIn(form);
    // Written before moving to the field, so that it is read together with it.
    flushSync(() => setFound(first ? [first, ...others] : []));
    if (!first) return;
    event.preventDefault();
    fieldOf(form, first.field === 'dates' ? 'closes' : first.field)?.focus();
  }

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
  const date = (name: FieldName) => <Field {...field(name)} type="date" className={styles.date} />;

  return (
    <form
      action={action}
      className={styles.form}
      noValidate
      onSubmit={trySaving}
      onChange={(event) => found && setFound(problemsIn(event.currentTarget))}
    >
      {intro && <p>{intro}</p>}
      <Field {...field('title')} autoComplete="off" autoFocus />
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

function problemsIn(element: HTMLFormElement): Problem[] {
  const form = new FormData(element);
  // A date with only its day and month reaches the form as if nothing had been written.
  for (const name of ['opens', 'closes', 'starts', 'ends'] as const) {
    if (fieldOf(element, name)?.validity.badInput) form.set(name, unfinished);
  }
  const read = readOpportunity(draftIn(form));
  return read.is === 'wrong' ? read.problems : [];
}

function fieldOf(form: HTMLFormElement, name: FieldName): HTMLInputElement | null {
  const field = form.elements.namedItem(name);
  return field instanceof HTMLInputElement ? field : null;
}

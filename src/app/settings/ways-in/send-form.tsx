'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import type { SendProblem } from '../../sign-in/actions';
import { doWork } from '../../sign-in/do-work';
import styles from '../../sign-in/form.module.css';
import { Button } from '../../ui/button';
import { Field, Problem } from '../../ui/field';
import { sendNewEmail, type NewEmailAnswer } from './actions';

type Send = (before: SendProblem | null, form: FormData) => Promise<SendProblem | null>;

/** The button that sends a code to the email of the person. */
export function SendForm({ send }: { send: Send }) {
  const t = useTranslations('WaysIn');
  const words = useSendProblem();
  const [problem, action] = useActionState(async (before: SendProblem | null, form: FormData) => send(before, await withWork(form)), null);
  return (
    <form action={action} className={styles.form}>
      <Button main>{t('send')}</Button>
      {problem && <Problem>{words(problem)}</Problem>}
    </form>
  );
}

/** Asks for the address that the person wants from now on. */
export function NewEmailForm({ current }: { current: string }) {
  const t = useTranslations('WaysIn');
  const example = useTranslations('SignIn');
  const words = useSendProblem();
  const [answer, action] = useActionState(
    async (before: NewEmailAnswer | null, form: FormData) => sendNewEmail(before, await withWork(form)),
    null,
  );
  return (
    <form action={action} className={styles.form} noValidate>
      <Field
        label={t('newEmail')}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={example('example')}
        defaultValue={answer?.email}
        note={t('newEmailMeans', { email: current })}
        problem={answer ? words(answer.problem) : undefined}
      />
      <Button main>{t('send')}</Button>
    </form>
  );
}

async function withWork(form: FormData): Promise<FormData> {
  form.set('work', await doWork());
  return form;
}

function useSendProblem() {
  const t = useTranslations('WaysIn');
  const signIn = useTranslations('SignIn');
  return (problem: SendProblem | 'same') =>
    problem === 'same' || problem === 'few-left' || problem === 'none-left' ? t(problem) : signIn(problem);
}

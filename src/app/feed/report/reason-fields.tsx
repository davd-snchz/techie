'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { longestWords, reasons, type Reason, type ReasonProblem } from '@/rules/report';
import { LongField, Problem } from '../../ui/field';
import { Options } from '../../ui/options';
import styles from './form.module.css';

type Props = {
  label: string;
  /** The reason chosen at the beginning, if there is one. */
  first?: Reason;
  /** What the words beside the reason are for, which can depend on it. */
  words: (reason: string) => { label: string; note?: string; required?: boolean };
  problem?: ReasonProblem | null;
};

/** Why a Post should not be in the Feed, and some words about it. What is written stays there if it cannot be sent. */
export function ReasonFields({ label, first, words, problem }: Props) {
  const t = useTranslations('Report');
  const [reason, setReason] = useState<string>(first ?? '');
  const [written, setWritten] = useState('');
  const options = reasons.map((one) => ({ value: one, words: t(`reasons.${one}`) }));
  return (
    <>
      <div className={styles.reasons} onChange={({ target }) => setReason((target as HTMLInputElement).value)}>
        <Options label={label} name="reason" options={options} chosen={reason} />
        {problem === 'reason-missing' && <Problem>{t('problems.reason-missing')}</Problem>}
      </div>
      <LongField
        {...words(reason)}
        name="words"
        rows={3}
        value={written}
        onChange={({ target }) => setWritten(target.value)}
        problem={problem && problem !== 'reason-missing' ? t(`problems.${problem}`, { most: longestWords }) : undefined}
      />
    </>
  );
}

'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useActionState, useRef } from 'react';
import { dayInWords } from '@/rules/day';
import type { Status } from '@/rules/opportunity';
import type { Passed } from '@/rules/passed';
import { Button } from '../../ui/button';
import { PassedInWords } from '../../ui/time-left';
import { useKeptFocus } from '../../use-kept-focus';
import { over, viewUnder } from '../../view';
import { Applied } from '../opportunity-words';
import { saveStatus, StatusChange } from '../opportunities/status-change';
import styles from './list.module.css';

type Shown = { id: string; title: string; status: Status };

/** What has passed. Where the person may have applied, a button says so and brings it back, which can be undone. */
export function PassedList({ passed }: { passed: Passed<Shown>[] }) {
  const t = useTranslations('Passed');
  const status = useTranslations('Status');
  const words = useTranslations('Opportunity');
  const language = useLocale();
  const address = usePathname();
  const view = viewUnder(address);
  const list = useRef<HTMLDivElement>(null);
  // What is no longer in the list leaves the focus where opening it does.
  useKeptFocus(address === view, () => list.current?.closest('dialog')?.querySelector('a') ?? null, list);
  const [answer, action] = useActionState(saveStatus, null);
  // Undoing it only puts it back in the list, where it can be seen.
  const shown = answer?.is === 'changed' && answer.status !== 'applied' ? null : answer;

  return (
    <div ref={list} className={styles.passed}>
      <StatusChange answer={shown} words={status('changed.appliedWithEvent')} action={action} />
      {passed.length === 0 && <p>{t('none')}</p>}
      <ul className={styles.list}>
        {passed.map(({ opportunity: { id, title, status: current }, last, asks }) => (
          <li key={id}>
            <div className={styles.words}>
              <Link id={`passed-${id}`} href={over(view, `/opportunities/${id}`)} scroll={false}>
                {title}
              </Link>
              <p className={styles.when}>
                <Applied status={current} />
                <PassedInWords last={last} />
              </p>
              <p className={styles.date}>
                {dayInWords(last.day, language)}
                {last.time && `, ${last.time}`}
              </p>
            </div>
            {asks && (
              <form action={action} className={styles.question}>
                <p>{words('didYouApply')}</p>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value="applied" />
                <Button id={`applied-${id}`} aria-labelledby={`applied-${id} passed-${id}`}>
                  {words('iApplied')}
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { inGroups, type Group } from '@/rules/branches';
import { monthOver } from '@/rules/day';
import { TimeLeft, TimeLeftInWords } from '../ui/time-left';
import { BranchShape, star } from './branch-shape';
import { Applied, exactDate, Facts, Ways, type Shown } from './opportunity-words';
import { PassedLink } from './passed/link';
import styles from './phone-timeline.module.css';
import type { ViewProps } from './timeline';

type Placed = Group<Shown>['branches'][number];

/** The Timeline of a phone: a line that runs down the left edge, with a branch for each date still ahead. */
export function PhoneTimeline({ limbs, today, todayInWords, hasPassed, choice, none }: ViewProps) {
  const t = useTranslations('Timeline');
  const language = useLocale();
  /** The branch that the person has touched, which is open. The first one always is. */
  const [touched, setTouched] = useState<string | null>(null);

  const groups = inGroups(limbs);
  const all = groups.flatMap(({ branches }) => branches);
  const open = all.find((branch) => keyOf(branch) === touched);
  /** Of the same Opportunity as the one that is open. */
  const isAnotherDate = (branch: Placed) => branch !== open && branch.opportunity.id === open?.opportunity.id;

  const heading = (name: string) => (name === 'week' || name === 'last' ? t(name) : monthOver(name, today, language));

  return (
    <>
      {choice}
      <div className={styles.line}>
        <div className={styles.top}>
          <p className={styles.now}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d={star(24, 22, { points: 4, waist: 0.16, minor: 0.5 })} />
            </svg>
            {todayInWords}
          </p>
          {hasPassed && <PassedLink />}
        </div>
        {all.length === 0 && <p className={styles.none}>{none}</p>}
        {groups.map(({ name, branches }) => (
          <section key={name ?? 'top'} className={styles.group}>
            {branches[0]!.emptyWeeks > 0 && <p className={styles.empty}>{t('empty', { weeks: branches[0]!.emptyWeeks })}</p>}
            {name && <h2>{heading(name)}</h2>}
            <ol>
              {branches.map((branch, index) => (
                <li key={keyOf(branch)}>
                  {index > 0 && branch.emptyWeeks > 0 && <p className={styles.empty}>{t('empty', { weeks: branch.emptyWeeks })}</p>}
                  {branch === all[0] ? (
                    <First branch={branch} isAnotherDate={isAnotherDate(branch)} touch={() => setTouched(keyOf(branch))} />
                  ) : (
                    <OneBranch
                      branch={branch}
                      isOpen={branch === open}
                      isAnotherDate={isAnotherDate(branch)}
                      toggle={() => setTouched(branch === open ? null : keyOf(branch))}
                    />
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

const keyOf = ({ opportunity, date }: Placed) => `${opportunity.id} ${date.name}`;

type FirstProps = { branch: Placed; isAnotherDate: boolean; touch: () => void };

/** The one that speaks first: the only one with the very large count, and always open. */
function First({ branch, isAnotherDate, touch }: FirstProps) {
  const { opportunity, date } = branch;
  const language = useLocale();
  return (
    <div className={`${styles.first} ${isAnotherDate ? styles.same : ''}`} onClick={touch} onFocus={touch}>
      <BranchShape branch={branch} applied={opportunity.status === 'applied'} first />
      <TimeLeft standing={{ is: 'ahead', next: date }} />
      <p className={styles.title}>
        <Applied status={opportunity.status} />
        <Link href={`/opportunities/${opportunity.id}`} scroll={false}>
          {opportunity.title}
        </Link>
      </p>
      <p className={styles.date}>{exactDate(date, language)}</p>
      <About opportunity={opportunity} first />
    </div>
  );
}

type BranchProps = {
  branch: Placed;
  isOpen: boolean;
  /** Whether it is of the same Opportunity as the one that is open. */
  isAnotherDate: boolean;
  toggle: () => void;
};

function OneBranch({ branch, isOpen, isAnotherDate, toggle }: BranchProps) {
  const { opportunity, date, isNext, begun } = branch;
  const language = useLocale();
  const id = useId();
  return (
    <div className={`${styles.branch} ${isNext ? '' : styles.later} ${isAnotherDate ? styles.same : ''}`}>
      <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={toggle}>
        <BranchShape branch={branch} applied={opportunity.status === 'applied'} />
        <span className={styles.words}>
          <span className={`${styles.when} ${date.urgent && isNext ? styles.urgent : ''}`}>
            <Applied status={opportunity.status} />
            <TimeLeftInWords date={date} notBegun={!isNext && !begun} />
          </span>{' '}
          <span className={styles.name}>{opportunity.title}</span> <span className={styles.date}>{exactDate(date, language)}</span>
        </span>
      </button>
      {isOpen && (
        <div id={id} className={styles.more}>
          <About opportunity={opportunity} />
        </div>
      )}
    </div>
  );
}

/** What an open branch adds: the Category, the place and the buttons. Only the first one has the main button. */
function About({ opportunity, first = false }: { opportunity: Shown; first?: boolean }) {
  return (
    <div className={styles.about}>
      <Facts opportunity={opportunity} />
      <Ways to={opportunity} main={first} />
    </div>
  );
}

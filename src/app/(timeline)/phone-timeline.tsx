'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { inGroups, type Group } from '@/rules/branches';
import { monthOver } from '@/rules/day';
import { star, stars } from '../ui/shapes';
import { exactDate, TimeLeft, TimeLeftInWords } from '../ui/time-left';
import { Block } from './block';
import block from './block.module.css';
import { BranchShape } from './branch-shape';
import { Applied, Facts, Title, Ways, type Shown } from './opportunity-words';
import { PassedLink } from './passed/link';
import styles from './phone-timeline.module.css';
import type { ViewProps } from './timeline';

type Placed = Group<Shown>['branches'][number];

/** The Timeline of a phone: a block with the one that speaks first, over a line that runs down with a branch for each of the other dates still ahead. */
export function PhoneTimeline({ limbs, today, todayInWords, hasPassed, choice, none }: ViewProps) {
  const t = useTranslations('Timeline');
  const language = useLocale();
  /** The only branch that is open, or none. */
  const [openKey, setOpenKey] = useState<string | null>(null);

  const all = inGroups(limbs);
  const first = all[0]?.branches[0];
  const groups = all.map(({ name, branches }) => ({ name, branches: branches.filter((branch) => branch !== first) })).filter(({ branches }) => branches.length > 0);
  const open = groups.flatMap(({ branches }) => branches).find((branch) => keyOf(branch) === openKey);
  // The one that the filter leaves out, or that is no longer there, does not come back open.
  if (openKey && !open) setOpenKey(null);

  /** How a branch stands beside the one that is open. */
  const standingOf = (branch: Placed): Standing => {
    if (!open) return 'quiet';
    if (branch === open) return 'open';
    return branch.opportunity.id === open.opportunity.id ? 'same' : 'faded';
  };

  const heading = (name: string) => (name === 'week' || name === 'last' ? t(name) : monthOver(name, today, language));

  return (
    <>
      <First branch={first} none={none} />
      {choice && <div className={styles.choice}>{choice}</div>}
      <div className={styles.line}>
        <div className={styles.top}>
          <p className={styles.now}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d={star(24, 24, 22, stars.now)} />
            </svg>
            {todayInWords}
          </p>
          {hasPassed && <PassedLink />}
        </div>
        {groups.map(({ name, branches }) => (
          <section key={name} className={styles.group}>
            {branches[0]!.emptyWeeks > 0 && <p className={styles.empty}>{t('empty', { weeks: branches[0]!.emptyWeeks })}</p>}
            {name && <h2>{heading(name)}</h2>}
            <ol>
              {branches.map((branch, index) => (
                <li key={keyOf(branch)}>
                  {index > 0 && branch.emptyWeeks > 0 && <p className={styles.empty}>{t('empty', { weeks: branch.emptyWeeks })}</p>}
                  <OneBranch branch={branch} standing={standingOf(branch)} toggle={() => setOpenKey(branch === open ? null : keyOf(branch))} />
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

/** The one that speaks first, or that there is none: the only one with the very large count, and always in sight. */
function First({ branch, none }: { branch: Placed | undefined; none: React.ReactNode }) {
  const language = useLocale();
  const heading = useId();
  if (!branch) {
    return (
      <Block about={null}>
        <p className={`${styles.none} ${block.said}`}>{none}</p>
      </Block>
    );
  }
  const { opportunity, date } = branch;
  const { id, status } = opportunity;
  return (
    <Block about={id} className={styles.first} aria-labelledby={heading}>
      <div key={`${id} count`} className={`${styles.count} ${block.said}`}>
        <BranchShape branch={branch} applied={status === 'applied'} first />
        <TimeLeft standing={{ is: 'ahead', next: date }} />
      </div>
      <h2 id={heading}>
        <Applied status={status} />
        <Title of={opportunity} inBlock />
      </h2>
      <div key={`${id} facts`} className={`${styles.facts} ${block.said}`}>
        <p className={styles.date}>{exactDate(date, language)}</p>
        <Facts opportunity={opportunity} />
      </div>
      <Ways to={opportunity} main inBlock />
    </Block>
  );
}

/** `same` is another date of the Opportunity that is open, and `quiet` any of them while none is. */
type Standing = 'open' | 'same' | 'faded' | 'quiet';

/** A box that unfolds with the Category, the place and the buttons. Its button covers it all, except for what has its own job. */
function OneBranch({ branch, standing, toggle }: { branch: Placed; standing: Standing; toggle: () => void }) {
  const { opportunity, date, isNext, begun } = branch;
  const language = useLocale();
  const id = useId();
  return (
    <div className={`${styles.branch} ${isNext ? '' : styles.later} ${styles[standing] ?? ''}`}>
      <button type="button" aria-expanded={standing === 'open'} aria-controls={id} onClick={toggle}>
        <BranchShape branch={branch} applied={opportunity.status === 'applied'} />
        <span className={styles.words}>
          <span className={`${styles.when} ${date.urgent && isNext ? styles.urgent : ''}`}>
            <Applied status={opportunity.status} />
            <TimeLeftInWords date={date} notBegun={!isNext && !begun} />
          </span>{' '}
          <span className={styles.name}>{opportunity.title}</span> <span className={styles.date}>{exactDate(date, language)}</span>
        </span>
      </button>
      <div id={id} className={styles.folds}>
        <div>
          <div className={styles.more}>
            <Facts opportunity={opportunity} />
            <Ways to={opportunity} main={false} />
          </div>
        </div>
      </div>
    </div>
  );
}

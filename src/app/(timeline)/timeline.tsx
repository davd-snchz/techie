'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { inGroups, type Group, type Limb } from '@/rules/branches';
import { dayInWords, monthOver } from '@/rules/day';
import type { Language } from '@/rules/language';
import type { DateSeen } from '@/rules/next-date';
import type { OpportunityFacts, Status } from '@/rules/opportunity';
import { ButtonLink } from '../ui/button-link';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import { TimeLeft, TimeLeftInWords } from '../ui/time-left';
import unseen from '../ui/unseen.module.css';
import { BranchShape, star } from './branch-shape';
import { PassedLink } from './passed/link';
import styles from './timeline.module.css';

/** What a branch says of its Opportunity. */
export type Shown = { id: string; title: string; status: Status } & Pick<OpportunityFacts, 'link' | 'category' | 'mode' | 'place'>;

type Placed = Group<Shown>['branches'][number];

const filters = ['all', 'pending', 'applied'] as const;
type Filter = (typeof filters)[number];

type TimelineProps = {
  limbs: Limb<Shown>[];
  today: string;
  todayInWords: React.ReactNode;
  /** Whether there is something in the list of what has passed. */
  hasPassed: boolean;
};

/** The Timeline of a phone: a line that runs down the left edge, with a branch for each date still ahead. */
export function Timeline({ limbs, today, todayInWords, hasPassed }: TimelineProps) {
  const t = useTranslations('Timeline');
  const language = useLocale();
  const [filter, setFilter] = useState<Filter>('all');
  /** The branch that the person has touched, which is open. The first one always is. */
  const [touched, setTouched] = useState<string | null>(null);

  const groups = inGroups(limbs.filter(({ opportunity }) => filter === 'all' || opportunity.status === filter));
  const all = groups.flatMap(({ branches }) => branches);
  const open = all.find((branch) => keyOf(branch) === touched);
  /** Of the same Opportunity as the one that is open. */
  const isAnotherDate = (branch: Placed) => branch !== open && branch.opportunity.id === open?.opportunity.id;

  const heading = (name: string) => (name === 'week' || name === 'last' ? t(name) : monthOver(name, today, language));

  return (
    <>
      <Choice
        label={t('show')}
        name="filter"
        options={filters.map((value) => ({ value, words: t(`filters.${value}`) }))}
        current={filter}
        action={(form) => setFilter(form.get('filter') as Filter)}
      />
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
        {filter !== 'all' && all.length === 0 && <p className={styles.none}>{t(`none.${filter}`)}</p>}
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

/** `Sat 6 Mar 2027`, with its time if it has one, both as they are for the person. */
const exactDate = ({ day, time }: DateSeen, language: Language) => dayInWords(day, language) + (time ? `, ${time}` : '');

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
function About({ opportunity: { id, link, category, mode, place }, first = false }: { opportunity: Shown; first?: boolean }) {
  const t = useTranslations('Timeline');
  const words = useTranslations('Opportunity');
  const online = mode === 'online';
  return (
    <div className={styles.about}>
      {(category || place || online) && (
        <p className={styles.facts}>
          {category && (
            <span>
              <Icon name={category} />
              {words(`categories.${category}`)}
            </span>
          )}{' '}
          {(place || online) && (
            <span>
              <Icon name={online ? 'online' : 'place'} />
              {place ?? words('modes.online')}
            </span>
          )}
        </p>
      )}
      <div className={styles.buttons}>
        {link && (
          <ButtonLink main={first} href={link} rel="noreferrer">
            <Icon name="open" />
            {t('website')}
          </ButtonLink>
        )}
        <ButtonLink href={`/opportunities/${id}`} scroll={false}>
          {t('details')}
        </ButtonLink>
      </div>
    </div>
  );
}

/** The check of what is applied to, with its word for whoever does not see it. */
function Applied({ status }: { status: Status }) {
  const t = useTranslations('Status');
  if (status !== 'applied') return null;
  return (
    <>
      <Icon name="applied" />
      <span className={unseen.unseen}>{t('applied')}. </span>
    </>
  );
}

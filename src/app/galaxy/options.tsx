import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { lines, minutesPerTurn, type GalaxyOptions } from '@/rules/galaxy-options';
import { amounts } from '@/rules/kept-options';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icons';
import styles from './options.module.css';

type Props = { options: GalaxyOptions; change: (change: Partial<GalaxyOptions>) => void };

/** What a person plays with: how many Stars there are, how fast they turn and the lines. They see it change behind. */
export function Options({ options, change }: Props) {
  const t = useTranslations('Galaxy.options');
  const id = useId();
  return (
    <>
      <button type="button" popoverTarget={id} aria-label={t('open')} title={t('open')}>
        <Icon name="options" />
      </button>
      <section id={id} popover="auto" className={styles.options} aria-label={t('open')}>
        <p aria-hidden="true">{t('amount')}</p>
        <Choice
          label={t('amount')}
          name="amount"
          options={amounts.map((value) => ({ value, words: value === 'all' ? t('all') : t('next', { howMany: value }) }))}
          current={options.amount}
          action={(form) => change({ amount: form.get('amount') as GalaxyOptions['amount'] })}
        />
        <div className={styles.minutes}>
          <p aria-hidden="true">{t('minutes')}</p>
          <Choice
            label={t('minutes')}
            name="minutes"
            options={minutesPerTurn.map((value) => ({ value, words: value }))}
            current={options.minutes}
            action={(form) => change({ minutes: form.get('minutes') as GalaxyOptions['minutes'] })}
          />
        </div>
        <p aria-hidden="true">{t('lines')}</p>
        <Choice
          label={t('lines')}
          name="lines"
          options={lines.map((value) => ({ value, words: t(value) }))}
          current={options.lines}
          action={(form) => change({ lines: form.get('lines') as GalaxyOptions['lines'] })}
        />
      </section>
    </>
  );
}

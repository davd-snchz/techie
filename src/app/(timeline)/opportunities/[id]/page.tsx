import { useLocale, useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Opportunity } from '@/operations/opportunities';
import { dayInWords, shortDay } from '@/rules/day';
import { asksIfApplied, datesOf, eventAhead, standing } from '@/rules/next-date';
import type { TimedDate } from '@/rules/opportunity';
import { anywhereOnEarth, placeOf } from '@/rules/time-zone';
import { Button } from '../../../ui/button';
import { ButtonLink } from '../../../ui/button-link';
import { Icon } from '../../../ui/icons';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import { More } from './more';
import { opportunityAt } from './opportunity';
import styles from './page.module.css';
import { statusForm } from './status-form';
import { StatusTabs } from './status-tabs';

export default async function OpportunityPage({ params }: PageProps<'/opportunities/[id]'>) {
  const { person, opportunity } = await opportunityAt(params);
  return <Details opportunity={opportunity} now={now()} timeZone={person.timeZone} />;
}

function Details({ opportunity, now, timeZone }: { opportunity: Opportunity; now: Date; timeZone: string }) {
  const t = useTranslations('Opportunity');
  const language = useLocale();

  const foot = (
    <div className={styles.foot}>
      <StatusTabs opportunity={opportunity} eventAhead={eventAhead(opportunity, now, timeZone)} />
      <div className={styles.actions}>
        <ButtonLink main href={`/opportunities/${opportunity.id}/edit`}>
          <Icon name="edit" />
          {t('edit')}
        </ButtonLink>
        <More opportunity={opportunity} />
      </div>
    </div>
  );

  return (
    <Layer title={t('details')} under="/" foot={foot}>
      <article className={styles.details}>
        <h3 className={styles.title}>{opportunity.title}</h3>
        <TimeLeft standing={standing(opportunity, now, timeZone)} />
        {asksIfApplied(opportunity, now, timeZone) && (
          <div className={styles.question}>
            <Icon name="date" />
            <p>
              <strong>{t('didYouApply')}</strong> {t('comesBack')}
            </p>
            <Button form={statusForm} name="status" value="applied">
              {t('iApplied')}
            </Button>
          </div>
        )}
        <dl className={styles.dates}>
          {datesOf(opportunity, now, timeZone).map(({ name, day, time, source, urgent }) => (
            <div key={name}>
              <dt>{t(name)}</dt>
              <dd>
                <span className={urgent ? styles.urgent : undefined}>
                  {dayInWords(day, language)}
                  {time && `, ${time}`}
                </span>{' '}
                {source && <Source date={source} />}
              </dd>
            </div>
          ))}
        </dl>
      </article>
    </Layer>
  );
}

/** The date as whoever announced it wrote it. */
function Source({ date: { date, time, timeZone } }: { date: TimedDate }) {
  const t = useTranslations('Opportunity');
  const day = shortDay(date, useLocale());
  return (
    <span className={styles.source}>
      {timeZone === anywhereOnEarth ? t('sourceAnywhere', { day, time }) : t('source', { day, time, place: placeOf(timeZone) })}
    </span>
  );
}

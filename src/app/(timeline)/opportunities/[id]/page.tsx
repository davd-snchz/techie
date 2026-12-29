import { useLocale, useTranslations } from 'next-intl';
import { notFound } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { openOpportunity, type Opportunity } from '@/operations/opportunities';
import { dayInWords, shortDay } from '@/rules/day';
import { datesOf, standing } from '@/rules/next-date';
import type { TimedDate } from '@/rules/opportunity';
import { anywhereOnEarth, placeOf } from '@/rules/time-zone';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import styles from './page.module.css';

export default async function OpportunityPage({ params }: PageProps<'/opportunities/[id]'>) {
  const person = await personOrSignIn();
  const opportunity = await openOpportunity(appDatabase(), person, (await params).id);
  if (!opportunity) notFound();
  return <Details opportunity={opportunity} now={now()} timeZone={person.timeZone} />;
}

function Details({ opportunity, now, timeZone }: { opportunity: Opportunity; now: Date; timeZone: string }) {
  const t = useTranslations('Opportunity');
  const language = useLocale();

  return (
    <Layer title={t('details')} under="/">
      <article className={styles.details}>
        <h3 className={styles.title}>{opportunity.title}</h3>
        <TimeLeft standing={standing(opportunity, now, timeZone)} />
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

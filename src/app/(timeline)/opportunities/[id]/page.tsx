import { useLocale, useTranslations } from 'next-intl';
import { notFound } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { openOpportunity, type Opportunity } from '@/operations/opportunities';
import { monthToOpen } from '@/rules/calendar';
import { calendarDay, dayInWords } from '@/rules/day';
import { datesOf, standing } from '@/rules/next-date';
import { personOrSignIn } from '../../../person';
import { Icon } from '../../../ui/symbol';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import beside from '../beside-calendar.module.css';
import { Calendar } from '../calendar';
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
  const { link, category, mode, place, description } = opportunity;
  const dates = datesOf(opportunity, now, timeZone);

  return (
    <Layer title={t('details')} under="/" wide>
      <div className={beside.both}>
        <article className={styles.details}>
          <h3 className={styles.title}>{opportunity.title}</h3>
          <TimeLeft standing={standing(opportunity, now, timeZone)} />
          <dl className={styles.list}>
            {dates.map(({ name, day, urgent }) => (
              <div key={name}>
                <dt>{t(name)}</dt>
                <dd className={`${styles.date} ${urgent ? styles.urgent : ''}`}>{dayInWords(day, language)}</dd>
              </div>
            ))}
          </dl>
          {(link || category || mode || place) && (
            <dl className={styles.list}>
              {link && (
                <Fact name={t('website')}>
                  <a href={link} rel="noreferrer">
                    {new URL(link).host}
                  </a>
                  <Icon name="open" />
                </Fact>
              )}
              {category && (
                <Fact name={t('category')}>
                  <Icon name={category} />
                  {t(`categories.${category}`)}
                </Fact>
              )}
              {mode && <Fact name={t('mode')}>{t(`modes.${mode}`)}</Fact>}
              {place && <Fact name={t('place')}>{place}</Fact>}
            </dl>
          )}
          {description && <p className={styles.description}>{description}</p>}
        </article>
        <div className={beside.calendar}>
          <Calendar dates={dates} today={calendarDay(now, timeZone)} opensOn={monthToOpen(opportunity, now, timeZone)} />
        </div>
      </div>
    </Layer>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className={styles.fact}>{children}</dd>
    </div>
  );
}

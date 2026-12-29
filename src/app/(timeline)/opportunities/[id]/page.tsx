import { useLocale, useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Opportunity } from '@/operations/opportunities';
import { monthToOpen } from '@/rules/calendar';
import { calendarDay, dayInWords, shortDay } from '@/rules/day';
import { asksIfApplied, datesOf, eventAhead, standing } from '@/rules/next-date';
import type { TimedDate } from '@/rules/opportunity';
import { anywhereOnEarth, placeOf } from '@/rules/time-zone';
import { Button } from '../../../ui/button';
import { ButtonLink } from '../../../ui/button-link';
import { Icon } from '../../../ui/icons';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import beside from '../beside-calendar.module.css';
import { Calendar } from '../calendar';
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
  const { link, category, mode, place, description, addedByAi, editedByAi } = opportunity;
  const dates = datesOf(opportunity, now, timeZone);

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
    <Layer title={t('details')} under="/" wide foot={foot}>
      <div className={beside.both}>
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
          <dl className={styles.list}>
            {dates.map(({ name, day, time, source, urgent }) => (
              <div key={name}>
                <dt>{t(name)}</dt>
                <dd className={styles.date}>
                  <span className={urgent ? styles.urgent : undefined}>
                    {dayInWords(day, language)}
                    {time && `, ${time}`}
                  </span>{' '}
                  {source && <Source date={source} />}
                </dd>
              </div>
            ))}
          </dl>
          {(link || category || mode || place || addedByAi || editedByAi) && (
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
              {addedByAi && (
                <Fact name={t('addedBy')}>
                  <ByAi {...addedByAi} timeZone={timeZone} />
                </Fact>
              )}
              {editedByAi && (
                <Fact name={t('editedByAi')}>
                  <ByAi {...editedByAi} timeZone={timeZone} />
                </Fact>
              )}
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

/** Which Connected AI did something, and what day it was for the person. */
function ByAi({ name, at, timeZone }: { name: string | null; at: Date; timeZone: string }) {
  const t = useTranslations('Opportunity');
  const day = dayInWords(calendarDay(at, timeZone), useLocale());
  return t(name ? 'ai' : 'unnamedAi', { name: name ?? '', day });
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

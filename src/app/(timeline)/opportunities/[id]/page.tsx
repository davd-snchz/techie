import { useLocale, useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Opportunity } from '@/operations/opportunities';
import { dayInWords } from '@/rules/day';
import { datesOf, standing } from '@/rules/next-date';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import { opportunityAt } from './opportunity';
import styles from './page.module.css';

export default async function OpportunityPage({ params }: PageProps<'/opportunities/[id]'>) {
  const { person, opportunity } = await opportunityAt(params);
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
          {datesOf(opportunity, now, timeZone).map(({ name, day, urgent }) => (
            <div key={name}>
              <dt>{t(name)}</dt>
              <dd className={urgent ? styles.urgent : undefined}>{dayInWords(day, language)}</dd>
            </div>
          ))}
        </dl>
      </article>
    </Layer>
  );
}

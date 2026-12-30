import { useLocale, useTranslations } from 'next-intl';
import { connection } from 'next/server';
import { now } from '@/clock';
import { inOrder } from '@/rules/who-speaks-first';
import styles from '../galaxy/galaxy.module.css';
import { starOf } from '../galaxy/star-of';
import { Shell } from '../shell';
import { manyOpportunities } from './many';
import { MeasuredGalaxy } from './measured-galaxy';

const timeZone = 'Europe/Madrid';

/** The Galaxy with as many Stars as it can have, to measure it on a real phone. Only `npm run measure` builds it. */
export default async function MeasurePage() {
  await connection();
  return <Measured moment={now()} />;
}

function Measured({ moment }: { moment: Date }) {
  const words = useTranslations('Opportunity');
  const language = useLocale();
  const stars = inOrder(manyOpportunities(moment, timeZone), moment, timeZone).map((one) => starOf(one, { now: moment, timeZone, words, language }));
  return (
    <Shell at="galaxy" ofTheView="night" full foot={false}>
      <main className={styles.stage}>
        <MeasuredGalaxy stars={stars} />
      </main>
    </Shell>
  );
}

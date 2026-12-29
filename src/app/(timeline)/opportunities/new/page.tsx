import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { comparableOpportunities } from '@/operations/opportunities';
import type { Comparable } from '@/rules/possible-duplicate';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { addOpportunity } from '../actions';
import { OpportunityForm } from '../opportunity-form';
import { DateZones } from '../zones';

export default async function NewOpportunityPage() {
  const person = await personOrSignIn();
  const others = await comparableOpportunities(appDatabase(), person);
  return <NewOpportunity others={others} now={now()} timeZone={person.timeZone} />;
}

function NewOpportunity(given: { others: Comparable[]; now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('new')} under="/" wide>
      <OpportunityForm save={addOpportunity} {...given} timeZones={<DateZones timeZone={given.timeZone} />} />
    </Layer>
  );
}

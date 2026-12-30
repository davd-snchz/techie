import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { comparableOpportunities } from '@/operations/opportunities';
import type { Comparable } from '@/rules/possible-duplicate';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { viewAsked } from '../../../view-asked';
import { addOpportunity } from '../actions';
import { OpportunityForm } from '../opportunity-form';
import { DateZones } from '../zones';

export default async function NewOpportunityPage() {
  const person = await personOrSignIn();
  const others = await comparableOpportunities(appDatabase(), person);
  return <NewOpportunity view={await viewAsked()} others={others} now={now()} timeZone={person.timeZone} />;
}

type Given = { others: Comparable[]; now: Date; timeZone: string };

function NewOpportunity({ view, ...given }: Given & { view: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('new')} under={view} wide>
      <OpportunityForm save={addOpportunity} {...given} timeZones={<DateZones timeZone={given.timeZone} />} />
    </Layer>
  );
}

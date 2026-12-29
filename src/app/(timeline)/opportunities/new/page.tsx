import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { addOpportunity } from '../actions';
import { OpportunityForm } from '../opportunity-form';
import { DateZones } from '../zones';

export default async function NewOpportunityPage() {
  const { timeZone } = await personOrSignIn();
  return <NewOpportunity now={now()} timeZone={timeZone} />;
}

function NewOpportunity(moment: { now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('new')} under="/" wide>
      <OpportunityForm save={addOpportunity} {...moment} timeZones={<DateZones timeZone={moment.timeZone} />} />
    </Layer>
  );
}

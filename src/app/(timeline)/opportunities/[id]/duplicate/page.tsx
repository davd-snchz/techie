import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Opportunity } from '@/operations/opportunities';
import { Layer } from '../../../../ui/layer';
import { addDuplicate } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { DateZones } from '../../zones';
import { opportunityAt } from '../opportunity';

export default async function DuplicateOpportunityPage({ params }: PageProps<'/opportunities/[id]/duplicate'>) {
  const { person, opportunity } = await opportunityAt(params);
  return <DuplicateOpportunity original={opportunity} now={now()} timeZone={person.timeZone} />;
}

function DuplicateOpportunity({ original, ...moment }: { original: Opportunity; now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('duplicate')} under={`/opportunities/${original.id}`} wide>
      <OpportunityForm
        save={addDuplicate.bind(null, original.id)}
        filledWith={original}
        {...moment}
        intro={t('notSavedYet')}
        timeZones={<DateZones timeZone={moment.timeZone} dates={original} />}
      />
    </Layer>
  );
}

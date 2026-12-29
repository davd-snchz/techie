import { useTranslations } from 'next-intl';
import type { Opportunity } from '@/operations/opportunities';
import { Layer } from '../../../../ui/layer';
import { addDuplicate } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { DateZones } from '../../zones';
import { opportunityAt } from '../opportunity';

export default async function DuplicateOpportunityPage({ params }: PageProps<'/opportunities/[id]/duplicate'>) {
  const { person, opportunity } = await opportunityAt(params);
  return <DuplicateOpportunity original={opportunity} timeZone={person.timeZone} />;
}

function DuplicateOpportunity({ original, timeZone }: { original: Opportunity; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('duplicate')} under={`/opportunities/${original.id}`}>
      <OpportunityForm
        save={addDuplicate.bind(null, original.id)}
        filledWith={original}
        timeZone={timeZone}
        timeZones={<DateZones timeZone={timeZone} dates={original} />}
        intro={t('notSavedYet')}
      />
    </Layer>
  );
}

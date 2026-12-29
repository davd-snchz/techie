import { useTranslations } from 'next-intl';
import type { Opportunity } from '@/operations/opportunities';
import { Layer } from '../../../../ui/layer';
import { addDuplicate } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { opportunityAt } from '../opportunity';

export default async function DuplicateOpportunityPage({ params }: PageProps<'/opportunities/[id]/duplicate'>) {
  return <DuplicateOpportunity original={(await opportunityAt(params)).opportunity} />;
}

function DuplicateOpportunity({ original }: { original: Opportunity }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('duplicate')} under={`/opportunities/${original.id}`}>
      <OpportunityForm save={addDuplicate.bind(null, original.id)} filledWith={original} intro={t('notSavedYet')} />
    </Layer>
  );
}

import { useTranslations } from 'next-intl';
import type { Opportunity } from '@/operations/opportunities';
import { Layer } from '../../../../ui/layer';
import { editOpportunity } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { opportunityAt } from '../opportunity';

export default async function EditOpportunityPage({ params }: PageProps<'/opportunities/[id]/edit'>) {
  return <EditOpportunity opportunity={(await opportunityAt(params)).opportunity} />;
}

function EditOpportunity({ opportunity }: { opportunity: Opportunity }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('edit')} under={`/opportunities/${opportunity.id}`}>
      <OpportunityForm save={editOpportunity.bind(null, opportunity.id)} filledWith={opportunity} button="save" />
    </Layer>
  );
}

import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Opportunity } from '@/operations/opportunities';
import { Layer } from '../../../../ui/layer';
import { over, type View } from '../../../../view';
import { viewAsked } from '../../../../view-asked';
import { editOpportunity } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { DateZones } from '../../zones';
import { opportunityAt } from '../opportunity';

export default async function EditOpportunityPage({ params }: PageProps<'/opportunities/[id]/edit'>) {
  const { person, opportunity } = await opportunityAt(params);
  return <EditOpportunity view={await viewAsked()} opportunity={opportunity} now={now()} timeZone={person.timeZone} />;
}

function EditOpportunity({ view, opportunity, ...moment }: { view: View; opportunity: Opportunity; now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('edit')} under={over(view, `/opportunities/${opportunity.id}`)} wide>
      <OpportunityForm
        save={editOpportunity.bind(null, opportunity.id)}
        filledWith={opportunity}
        status={opportunity.status}
        {...moment}
        button="save"
        timeZones={<DateZones timeZone={moment.timeZone} dates={opportunity} />}
      />
    </Layer>
  );
}

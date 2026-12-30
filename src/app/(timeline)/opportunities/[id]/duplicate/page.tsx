import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { comparableOpportunities, type Opportunity } from '@/operations/opportunities';
import type { Comparable } from '@/rules/possible-duplicate';
import { Layer } from '../../../../ui/layer';
import { over, type View } from '../../../../view';
import { viewAsked } from '../../../../view-asked';
import { addDuplicate } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { DateZones } from '../../zones';
import { opportunityAt } from '../opportunity';

export default async function DuplicateOpportunityPage({ params }: PageProps<'/opportunities/[id]/duplicate'>) {
  const { person, opportunity } = await opportunityAt(params);
  const others = await comparableOpportunities(appDatabase(), person, { except: opportunity.id });
  return <DuplicateOpportunity view={await viewAsked()} original={opportunity} others={others} now={now()} timeZone={person.timeZone} />;
}

function DuplicateOpportunity({ view, original, ...given }: { view: View; original: Opportunity; others: Comparable[]; now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('duplicate')} under={over(view, `/opportunities/${original.id}`)} wide>
      <OpportunityForm
        save={addDuplicate.bind(null, original.id)}
        filledWith={original}
        {...given}
        intro={t('notSavedYet')}
        timeZones={<DateZones timeZone={given.timeZone} dates={original} />}
      />
    </Layer>
  );
}

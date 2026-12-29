import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { comparableOpportunities, type Opportunity } from '@/operations/opportunities';
import type { Comparable } from '@/rules/possible-duplicate';
import { Layer } from '../../../../ui/layer';
import { addDuplicate } from '../../actions';
import { OpportunityForm } from '../../opportunity-form';
import { DateZones } from '../../zones';
import { opportunityAt } from '../opportunity';

export default async function DuplicateOpportunityPage({ params }: PageProps<'/opportunities/[id]/duplicate'>) {
  const { person, opportunity } = await opportunityAt(params);
  const others = await comparableOpportunities(appDatabase(), person, { except: opportunity.id });
  return <DuplicateOpportunity original={opportunity} others={others} now={now()} timeZone={person.timeZone} />;
}

function DuplicateOpportunity({ original, ...given }: { original: Opportunity; others: Comparable[]; now: Date; timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('duplicate')} under={`/opportunities/${original.id}`} wide>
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

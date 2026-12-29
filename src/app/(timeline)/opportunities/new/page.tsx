import { useTranslations } from 'next-intl';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { OpportunityForm } from '../opportunity-form';

export default async function NewOpportunityPage() {
  const { timeZone } = await personOrSignIn();
  return <NewOpportunity timeZone={timeZone} />;
}

function NewOpportunity({ timeZone }: { timeZone: string }) {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('new')} under="/">
      <OpportunityForm timeZone={timeZone} />
    </Layer>
  );
}

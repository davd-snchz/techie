import { useTranslations } from 'next-intl';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { OpportunityForm } from '../opportunity-form';

export default async function NewOpportunityPage() {
  await personOrSignIn();
  return <NewOpportunity />;
}

function NewOpportunity() {
  const t = useTranslations('OpportunityForm');
  return (
    <Layer title={t('new')} under="/">
      <OpportunityForm />
    </Layer>
  );
}

import { getTranslations } from 'next-intl/server';
import { Layer } from '../../../ui/layer';
import { viewAsked } from '../../../view-asked';

export default async function NoSuchOpportunity() {
  const t = await getTranslations('Opportunity');
  return (
    <Layer title={t('details')} under={await viewAsked()}>
      <p>{t('notFound')}</p>
    </Layer>
  );
}

import { useTranslations } from 'next-intl';
import { Layer } from '../../../ui/layer';

export default function NoSuchOpportunity() {
  const t = useTranslations('Opportunity');
  return (
    <Layer title={t('details')} under="/">
      <p>{t('notFound')}</p>
    </Layer>
  );
}

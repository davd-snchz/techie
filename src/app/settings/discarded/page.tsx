import { useTranslations } from 'next-intl';
import { appDatabase } from '@/database/app';
import { discardedOpportunities, type Opportunity } from '@/operations/opportunities';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { Back } from '../back';
import { DiscardedList } from './list';

export default async function DiscardedPage() {
  return <Discarded opportunities={await discardedOpportunities(appDatabase(), await personOrSignIn())} />;
}

function Discarded({ opportunities }: { opportunities: Opportunity[] }) {
  const t = useTranslations('Discarded');
  return (
    <Shell at="settings" slim foot={false}>
      <Back />
      <h1>{t('title')}</h1>
      <DiscardedList opportunities={opportunities.map(({ id, title }) => ({ id, title }))} />
    </Shell>
  );
}

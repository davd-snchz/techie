import { useTranslations } from 'next-intl';
import { appDatabase } from '@/database/app';
import { discardedOpportunities, type Opportunity } from '@/operations/opportunities';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { Back } from '../back';
import { DiscardedList } from './list';

/** The list stays in its place under the details of one that is opened from it. */
export default async function DiscardedLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Discarded opportunities={await discardedOpportunities(appDatabase(), await personOrSignIn())} />
      {children}
    </>
  );
}

function Discarded({ opportunities }: { opportunities: Opportunity[] }) {
  const t = useTranslations('Discarded');
  return (
    <Shell at="settings" slim foot={false}>
      <Back />
      {/* The focus goes here when what had it leaves the list. */}
      <h1 tabIndex={-1}>{t('title')}</h1>
      <DiscardedList opportunities={opportunities.map(({ id, title }) => ({ id, title }))} />
    </Shell>
  );
}

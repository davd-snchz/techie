import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { appDatabase } from '@/database/app';
import { discardedOpportunities, type Opportunity } from '@/operations/opportunities';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { DiscardedList } from './list';
import styles from './page.module.css';

export default async function DiscardedPage() {
  return <Discarded opportunities={await discardedOpportunities(appDatabase(), await personOrSignIn())} />;
}

function Discarded({ opportunities }: { opportunities: Opportunity[] }) {
  const t = useTranslations('Discarded');
  return (
    <Shell at="settings" slim foot={false}>
      <Link href="/settings" className={styles.back}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 4L2 12L10 20L12 18L7.4 13.4H22V10.6H7.4L12 6Z" />
        </svg>
        {t('back')}
      </Link>
      <h1>{t('title')}</h1>
      <DiscardedList opportunities={opportunities.map(({ id, title }) => ({ id, title }))} />
    </Shell>
  );
}

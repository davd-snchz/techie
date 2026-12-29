import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Person } from '@/operations/sign-in';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Today } from '../today';
import { ButtonLink } from '../ui/button-link';
import styles from './layout.module.css';

/** The front page. It stays in its place under the layer of an Opportunity, which has its own address. */
export default async function FrontPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <FrontPage person={await currentPerson()} />
      {children}
    </>
  );
}

function FrontPage({ person }: { person: Person | null }) {
  const t = useTranslations('FirstPage');
  return (
    <Shell link={person ? 'settings' : 'signIn'}>
      <main className={styles.main}>
        <h1 className={styles.purpose}>{t('purpose')}</h1>
        <p className={styles.today}>
          <Today now={now().toISOString()} accountTimeZone={person?.timeZone} />
        </p>
        {person && (
          <ButtonLink main href="/opportunities/new">
            {t('add')}
          </ButtonLink>
        )}
      </main>
    </Shell>
  );
}

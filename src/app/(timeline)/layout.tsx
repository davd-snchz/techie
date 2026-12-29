import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import type { Person } from '@/operations/sign-in';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Today } from '../today';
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
    <Shell {...(person ? { at: 'timeline' } : { signIn: true })}>
      <main className={styles.main}>
        <h1 className={styles.purpose}>{t('purpose')}</h1>
        <p className={styles.today}>
          <Today now={now().toISOString()} accountTimeZone={person?.timeZone} />
        </p>
      </main>
    </Shell>
  );
}

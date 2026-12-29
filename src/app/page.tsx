import { getTranslations } from 'next-intl/server';
import { now } from '@/clock';
import styles from './page.module.css';
import { currentPerson } from './person';
import { Shell } from './shell';
import { Today } from './today';

export default async function FirstPage() {
  const t = await getTranslations('FirstPage');
  const person = await currentPerson();

  return (
    <Shell link={person ? 'settings' : 'signIn'}>
      <main className={styles.main}>
        <h1 className={styles.purpose}>{t('purpose')}</h1>
        <p className={styles.today}>
          <Today now={now().toISOString()} accountTimeZone={person?.timeZone} />
        </p>
      </main>
    </Shell>
  );
}

import { useTranslations } from 'next-intl';
import type { Person } from '@/operations/sign-in';
import { personOrSignIn } from '../person';
import { Shell } from '../shell';
import { leave } from '../sign-in/actions';
import { Button } from '../ui/button';
import styles from './page.module.css';

export default async function SettingsPage() {
  return <Settings person={await personOrSignIn()} />;
}

function Settings({ person }: { person: Person }) {
  const t = useTranslations('Settings');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <dl className={styles.list}>
        <dt>{t('publicName')}</dt>
        <dd>{person.publicName}</dd>
        <dt>{t('email')}</dt>
        <dd>{person.email}</dd>
      </dl>
      <form action={leave}>
        <Button>{t('signOut')}</Button>
      </form>
    </Shell>
  );
}

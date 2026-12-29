import { headers } from 'next/headers';
import { useTranslations } from 'next-intl';
import { appAuth } from '@/auth/app';
import { signedInRecently } from '@/operations/personal-data';
import type { Person } from '@/operations/sign-in';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { Icon } from '../../ui/icons';
import { Button } from '../../ui/button';
import { ButtonLink } from '../../ui/button-link';
import styles from '../page.module.css';
import { deleteForGood, signInAgain } from './actions';

export default async function DeleteAccountPage() {
  const person = await personOrSignIn();
  return <DeleteAccount person={person} recent={await signedInRecently(appAuth(), await headers())} />;
}

function DeleteAccount({ person: { id, publicName, email }, recent }: { person: Person; recent: boolean }) {
  const t = useTranslations('DeleteAccount');
  return (
    <Shell slim foot={false}>
      <h1>{t('title')}</h1>
      <p className={styles.whose}>{t.rich('whose', { publicName, email, strong: (words) => <strong>{words}</strong> })}</p>
      <p>{t('what')}</p>
      {!recent && <p>{t('again')}</p>}
      <div className={styles.ways}>
        <ButtonLink href="/settings">{t('keep')}</ButtonLink>
        {recent ? (
          <form action={deleteForGood}>
            <input type="hidden" name="account" value={id} />
            <Button quiet>
              <Icon name="remove" />
              {t('delete')}
            </Button>
          </form>
        ) : (
          <form action={signInAgain}>
            <Button>{t('signIn')}</Button>
          </form>
        )}
      </div>
    </Shell>
  );
}

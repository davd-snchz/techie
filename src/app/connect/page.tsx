import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { appAuth } from '@/auth/app';
import { askedConnection, type AskedConnection } from '@/operations/connections';
import { Shell } from '../shell';
import { step } from '../sign-in/steps';
import { Button } from '../ui/button';
import { answer, signInAgain } from './actions';
import { NotAsked } from './not-asked';
import styles from './page.module.css';
import { queryOf } from './query';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Asks the person whether to connect an AI. */
export default async function ConnectPage({ searchParams }: Props) {
  const query = queryOf(await searchParams);
  const asked = await askedConnection(appAuth(), await headers(), query);
  switch (asked.is) {
    case 'signed-out':
      return redirect(step('email', asked.next));
    case 'over':
      return <NotAsked why="over" />;
    case 'asked':
      return <Question {...asked} query={query.toString()} />;
  }
}

type Asked = Extract<AskedConnection, { is: 'asked' }> & { query: string };

function Question({ person: { id, publicName, email }, name, sentTo, recent, query }: Asked) {
  const t = useTranslations('Connect');
  const strong = (words: React.ReactNode) => <strong>{words}</strong>;
  return (
    <Shell slim foot={false}>
      <h1>{t('title')}</h1>
      <p className={styles.words}>
        {name ? t.rich('named', { name, publicName, email, strong }) : t.rich('unnamed', { publicName, email, strong })}
      </p>
      <dl className={styles.limits}>
        <dt>{t('can')}</dt>
        <dd>{t('canDo')}</dd>
        <dt>{t('cannot')}</dt>
        <dd>{t('cannotDo')}</dd>
      </dl>
      <div className={styles.sentTo}>
        {sentTo.is === 'site' ? (
          <>
            <p>{t.rich('toSite', { domain: sentTo.domain, strong })}</p>
            <p>{t('onlySite')}</p>
          </>
        ) : (
          <>
            <p>{t.rich('toProgram', { address: sentTo.address, strong })}</p>
            <p>{t.rich('onlyProgram', { strong })}</p>
          </>
        )}
      </div>
      <p className={styles.note}>{t('lasts')}</p>
      {!recent && <p>{t('again')}</p>}
      <form action={answer} className={styles.ways}>
        <input type="hidden" name="account" value={id} />
        <input type="hidden" name="query" value={query} />
        {recent ? (
          <Button main name="answer" value="connect">
            {t('connect')}
          </Button>
        ) : (
          <Button main formAction={signInAgain}>
            {t('signIn')}
          </Button>
        )}
        <Button name="answer" value="cancel">
          {t('cancel')}
        </Button>
      </form>
    </Shell>
  );
}

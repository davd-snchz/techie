import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { emailToProve } from '@/operations/google';
import { returnPath } from '@/rules/return-path';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Problem } from '../ui/field';
import { read } from './cookies';
import { EmailForm } from './email-form';
import { GoogleForm } from './google-button';
import styles from './google-button.module.css';

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { next: asked, google } = await searchParams;
  const next = returnPath(asked);
  if (await currentPerson()) redirect(next);
  const toProve = await emailToProve(appAuth(), await read('google'), now());
  return <SignIn next={next} offersGoogle={appAuth().offersGoogle} googleFailed={google === 'failed'} toProve={toProve} />;
}

type Props = {
  next: string;
  offersGoogle: boolean;
  googleFailed: boolean;
  /** The email of a Google account that needs a code, if the person comes from there. */
  toProve: string | null;
};

function SignIn({ next, offersGoogle, googleFailed, toProve }: Props) {
  const t = useTranslations('SignIn');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      {googleFailed && <Problem>{t('googleFailed')}</Problem>}
      {offersGoogle && (
        <>
          <GoogleForm next={next} />
          <p className={styles.or}>{t('or')}</p>
        </>
      )}
      {toProve && <p role="status">{t('googleNeedsCode')}</p>}
      <EmailForm next={next} email={toProve ?? undefined} />
    </Shell>
  );
}

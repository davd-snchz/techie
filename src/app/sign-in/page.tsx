import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath, takeTicket } from '@/rules/return-path';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Problem } from '../ui/field';
import { EmailForm } from './email-form';
import { GoogleForm } from './google-button';
import form from './form.module.css';
import styles from './google-button.module.css';
import { googleWay, type GoogleWay } from './google-way';

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { next: asked, google } = await searchParams;
  const next = returnPath(asked);
  if (await currentPerson()) redirect(takeTicket(next).place);
  return <SignIn next={next} google={await googleWay()} googleFailed={google === 'failed'} />;
}

function SignIn({ next, google, googleFailed }: { next: string; google: GoogleWay; googleFailed: boolean }) {
  const t = useTranslations('SignIn');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      {googleFailed && <Problem>{t('googleFailed')}</Problem>}
      {google.offered && (
        <>
          <div className={form.google}>
            <GoogleForm sent={{ next }} />
            <p className={form.note}>{t('stays')}</p>
          </div>
          <p className={styles.or}>{t('or')}</p>
        </>
      )}
      {google.toProve && <p role="status">{t('googleNeedsCode')}</p>}
      <EmailForm next={next} email={google.toProve ?? undefined} googleInstead={google.instead} />
    </Shell>
  );
}

import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { GoogleForm } from '../../sign-in/google-button';
import { Back } from '../back';
import { linkWithGoogle } from '../ways-in/actions';
import { GoogleProblem, Prove } from '../ways-in/prove';
import { provedHere } from '../ways-in/proved';

export default async function LinkGooglePage({ searchParams }: PageProps<'/settings/google'>) {
  const { email } = await personOrSignIn();
  if (!appAuth().offersGoogle) redirect('/settings');
  const { proof, google } = await searchParams;
  return (
    <Shell at="settings" slim foot={false}>
      {(await provedHere('link-google')) ? (
        <ChooseGoogle problem={google} />
      ) : (
        <Prove purpose="link-google" email={email} over={proof === 'over'} googleProblem={google} />
      )}
    </Shell>
  );
}

function ChooseGoogle({ problem }: { problem: unknown }) {
  const t = useTranslations('WaysIn');
  return (
    <>
      <Back />
      <h1>{t('link-google')}</h1>
      <GoogleProblem problem={problem} />
      <p>{t('choose')}</p>
      <GoogleForm action={linkWithGoogle} sent={{}} />
    </>
  );
}

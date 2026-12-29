import { headers } from 'next/headers';
import { useTranslations } from 'next-intl';
import { appAuth } from '@/auth/app';
import { opensWithGoogle } from '@/operations/google-trip';
import type { Purpose } from '@/operations/proof';
import { GoogleForm } from '../../sign-in/google-button';
import google from '../../sign-in/google-button.module.css';
import { Problem } from '../../ui/field';
import { Back } from '../back';
import { proveWithGoogle, sendProof } from './actions';
import { SendForm } from './send-form';

type Props = { purpose: Purpose; email: string; over: boolean; googleProblem: unknown };

/** The first step of changing the ways in: the person proves who they are, however they can. */
export async function Prove(props: Props) {
  return <Ways {...props} withGoogle={appAuth().offersGoogle && (await opensWithGoogle(appAuth(), await headers()))} />;
}

function Ways({ purpose, email, over, googleProblem, withGoogle }: Props & { withGoogle: boolean }) {
  const t = useTranslations('WaysIn');
  const signIn = useTranslations('SignIn');
  return (
    <>
      <Back />
      <h1>{t(purpose)}</h1>
      {over && <Problem>{t('over')}</Problem>}
      <GoogleProblem problem={googleProblem} />
      <p>{t('first')}</p>
      {withGoogle && (
        <>
          <GoogleForm action={proveWithGoogle} sent={{ purpose }} />
          <p className={google.or}>{signIn('or')}</p>
        </>
      )}
      <p>{t.rich('sendTo', { email, strong: (words) => <strong>{words}</strong> })}</p>
      <SendForm send={sendProof.bind(null, purpose)} />
    </>
  );
}

const googleProblems = ['failed', 'other-google', 'of-another', 'already-linked'] as const;

/** What went wrong at Google, as the address of the page says it. */
export function GoogleProblem({ problem }: { problem: unknown }) {
  const t = useTranslations('WaysIn.google');
  const known = googleProblems.find((one) => one === problem);
  return known && <Problem>{t(known)}</Problem>;
}

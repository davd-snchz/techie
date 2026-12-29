import { useTranslations } from 'next-intl';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { Problem } from '../../ui/field';
import { Back } from '../back';
import { Prove } from '../ways-in/prove';
import { provedHere } from '../ways-in/proved';
import { NewEmailForm } from '../ways-in/send-form';

export default async function ChangeEmailPage({ searchParams }: PageProps<'/settings/email'>) {
  const { email } = await personOrSignIn();
  const { proof, google, email: chosen } = await searchParams;
  return (
    <Shell at="settings" slim foot={false}>
      {(await provedHere('change-email')) ? (
        <NewEmail current={email} taken={chosen === 'taken'} />
      ) : (
        <Prove purpose="change-email" email={email} over={proof === 'over'} googleProblem={google} />
      )}
    </Shell>
  );
}

function NewEmail({ current, taken }: { current: string; taken: boolean }) {
  const t = useTranslations('WaysIn');
  return (
    <>
      <Back />
      <h1>{t('change-email')}</h1>
      {taken && <Problem>{t('taken')}</Problem>}
      <NewEmailForm current={current} />
    </>
  );
}

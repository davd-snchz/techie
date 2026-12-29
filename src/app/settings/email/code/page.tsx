import { redirect } from 'next/navigation';
import { personOrSignIn } from '../../../person';
import { Shell } from '../../../shell';
import { ProveCode } from '../../ways-in/code';
import { pathOf } from '../../ways-in/paths';
import { provedHere } from '../../ways-in/proved';

export default async function ProveToChangeEmailPage() {
  const { email } = await personOrSignIn();
  if (await provedHere('change-email')) redirect(pathOf['change-email']);
  return (
    <Shell at="settings" slim foot={false}>
      <ProveCode purpose="change-email" email={email} />
    </Shell>
  );
}

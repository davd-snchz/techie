import { redirect } from 'next/navigation';
import { personOrSignIn } from '../../../person';
import { Shell } from '../../../shell';
import { read } from '../../../sign-in/cookies';
import { NewEmailCode } from '../../ways-in/code';
import { pathOf } from '../../ways-in/paths';
import { provedHere } from '../../ways-in/proved';

export default async function NewEmailCodePage() {
  await personOrSignIn();
  const email = await read('newEmail');
  if (!email || !(await provedHere('change-email'))) redirect(pathOf['change-email']);
  return (
    <Shell at="settings" slim foot={false}>
      <NewEmailCode email={email} />
    </Shell>
  );
}

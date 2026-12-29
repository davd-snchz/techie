import { redirect } from 'next/navigation';
import { personOrSignIn } from '../../../person';
import { Shell } from '../../../shell';
import { ProveCode } from '../../ways-in/code';
import { pathOf } from '../../ways-in/paths';
import { provedHere } from '../../ways-in/proved';

export default async function ProveToLinkGooglePage() {
  const { email } = await personOrSignIn();
  if (await provedHere('link-google')) redirect(pathOf['link-google']);
  return (
    <Shell at="settings" slim foot={false}>
      <ProveCode purpose="link-google" email={email} />
    </Shell>
  );
}

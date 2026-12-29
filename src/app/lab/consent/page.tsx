import { verifyOAuthQueryParams } from '@better-auth/oauth-provider';
import { headers } from 'next/headers';
import { appAuth } from '@/lab/app-auth';
import { Consent } from '@/lab/ui';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const all = Object.entries(await searchParams).flatMap(([key, value]) => [value].flat().map((one) => [key, one]));
  const signedNames = new Set(['sig', 'ba_param', ...all.filter(([key]) => key === 'ba_param').map(([, name]) => name)]);
  const signed = new URLSearchParams(all.filter(([key]) => signedNames.has(key)) as [string, string][]);
  const { secret } = await appAuth().$context;
  if (!(await verifyOAuthQueryParams(signed.toString(), secret))) return <main>This request is not valid any more.</main>;

  const clientId = signed.get('client_id') ?? '';
  const target = new URL(signed.get('redirect_uri') ?? '');
  const client = await appAuth().api.getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() });
  const onThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname);

  return (
    <main>
      <h1>Connect an AI</h1>
      <p>
        It calls itself <strong>{client.client_name}</strong>
        {clientId.startsWith('https:') && <> and is described at {new URL(clientId).host}</>}.
      </p>
      <p>
        Access is sent to <strong>{target.host || target.href}</strong>.{' '}
        {onThisComputer && 'That is a program on your own computer. Accept only if you have just started it.'}
      </p>
      <p>Permission: {signed.get('scope')}</p>
      <Consent />
    </main>
  );
}

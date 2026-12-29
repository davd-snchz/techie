import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { appDatabase } from '@/database/app';
import { appAuth } from '@/lab/app-auth';
import { listConnections } from '@/lab/connections';
import { mcpAddress } from '@/lab/settings';
import { Disconnect, SignOut } from '@/lab/ui';

export default async function Page() {
  const session = await appAuth().api.getSession({ headers: await headers() });
  if (!session) redirect('/lab/sign-in');
  const connections = await listConnections(appDatabase(), session.user.id);
  return (
    <main>
      <h1>{session.user.name}</h1>
      <p>Signed in until {session.session.expiresAt.toISOString()}. <SignOut /></p>
      <h2>Connected AIs</h2>
      <p>Address to connect: {mcpAddress}</p>
      <ul>
        {connections.map(({ clientId, name, since }) => (
          <li key={clientId}>
            {name} ({clientId}), since {since.toISOString()} <Disconnect clientId={clientId} />
          </li>
        ))}
      </ul>
    </main>
  );
}

import { cookies } from 'next/headers';
import { appAuth } from '@/lab/app-auth';
import { pendingCookie, readPending } from '@/lab/pending-account';
import { Welcome } from '@/lab/ui';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const { secretConfig } = await appAuth().$context;
  const pending = await readPending((await cookies()).get(pendingCookie)?.value, secretConfig);
  const { error } = await searchParams;
  if (!pending) return <main>Nothing is waiting. Sign in again. {error}</main>;
  return (
    <main>
      <h1>One more step</h1>
      <p>Your account does not exist yet. {pending.email} is only seen by you.</p>
      <Welcome />
    </main>
  );
}

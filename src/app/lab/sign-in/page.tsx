import { lab } from '@/lab/settings';
import { SignIn } from '@/lab/ui';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main>
      <h1>Sign in</h1>
      <SignIn google={Boolean(lab.googleClientId)} />
    </main>
  );
}

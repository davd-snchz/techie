import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath } from '@/rules/return-path';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { EmailForm } from './email-form';

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const next = returnPath((await searchParams).next);
  if (await currentPerson()) redirect(next);
  return <SignIn next={next} />;
}

function SignIn({ next }: { next: string }) {
  const t = useTranslations('SignIn');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <EmailForm next={next} />
    </Shell>
  );
}

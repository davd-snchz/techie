import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath } from '@/rules/return-path';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { read } from '../cookies';
import { step } from '../steps';
import { CodeForm } from './code-form';

export default async function CodePage({ searchParams }: PageProps<'/sign-in/code'>) {
  const next = returnPath((await searchParams).next);
  if (await currentPerson()) redirect(next);
  const email = await read('email');
  if (!email) redirect(step('email', next));
  return <Code email={email} next={next} />;
}

function Code({ email, next }: { email: string; next: string }) {
  const t = useTranslations('Code');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <p>{t.rich('sentTo', { email, strong: (words) => <strong>{words}</strong> })}</p>
      <CodeForm next={next} back={step('email', next)} />
    </Shell>
  );
}

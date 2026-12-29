import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath } from '@/rules/return-path';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { read } from '../cookies';
import { googleWay } from '../google-way';
import { step } from '../steps';
import { CodeForm } from './code-form';

export default async function CodePage({ searchParams }: PageProps<'/sign-in/code'>) {
  const next = returnPath((await searchParams).next);
  if (await currentPerson()) redirect(next);
  const email = await read('email');
  if (!email) redirect(step('email', next));
  return <Code email={email} next={next} onlyAccounts={!!(await read('onlyAccounts'))} googleInstead={(await googleWay()).instead} />;
}

type Props = { email: string; next: string; onlyAccounts: boolean; googleInstead: boolean };

function Code({ email, next, onlyAccounts, googleInstead }: Props) {
  const t = useTranslations('Code');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <p>{t.rich(onlyAccounts ? 'sentIfAccount' : 'sentTo', { email, strong: (words) => <strong>{words}</strong> })}</p>
      {onlyAccounts && <p>{t('newToday', { google: String(googleInstead) })}</p>}
      <CodeForm next={next} back={step('email', next)} googleInstead={googleInstead} />
    </Shell>
  );
}

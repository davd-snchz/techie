import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath, takeTicket } from '@/rules/return-path';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { read } from '../cookies';
import { step } from '../steps';
import { AccountForm } from './account-form';

export default async function NamePage({ searchParams }: PageProps<'/sign-in/name'>) {
  const next = returnPath((await searchParams).next);
  if (await currentPerson()) redirect(takeTicket(next).place);
  if (!(await read('held'))) redirect(step('email', next));
  return <NewAccount next={next} />;
}

function NewAccount({ next }: { next: string }) {
  const t = useTranslations('NewAccount');
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <AccountForm next={next} />
    </Shell>
  );
}

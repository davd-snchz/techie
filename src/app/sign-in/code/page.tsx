import Link from 'next/link';
import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { returnPath, takeTicket } from '@/rules/return-path';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { sendCodeAgain, tryCode } from '../actions';
import { read } from '../cookies';
import { googleWay } from '../google-way';
import { step } from '../steps';
import { CodeForm } from './code-form';

export default async function CodePage({ searchParams }: PageProps<'/sign-in/code'>) {
  const next = returnPath((await searchParams).next);
  if (await currentPerson()) redirect(takeTicket(next).place);
  const email = await read('email');
  if (!email) redirect(step('email', next));
  return <Code email={email} next={next} onlyAccounts={!!(await read('onlyAccounts'))} googleInstead={(await googleWay()).instead} />;
}

type Props = { email: string; next: string; onlyAccounts: boolean; googleInstead: boolean };

function Code({ email, next, onlyAccounts, googleInstead }: Props) {
  const t = useTranslations('Code');
  const sending = useTranslations('SignIn');
  const google = String(googleInstead);
  const problems = { 'few-left': sending('few-left', { google }), 'none-left': sending('none-left', { google }) };
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <p>{t.rich(onlyAccounts ? 'sentIfAccount' : 'sentTo', { email, strong: (words) => <strong>{words}</strong> })}</p>
      {onlyAccounts && <p>{t('newToday', { google: String(googleInstead) })}</p>}
      <CodeForm next={next} tryCode={tryCode} sendAgain={sendCodeAgain} problems={problems} note={sending('stays')}>
        <Link href={step('email', next)}>{t('otherEmail')}</Link>
      </CodeForm>
    </Shell>
  );
}

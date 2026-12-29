import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Purpose } from '@/operations/proof';
import { CodeForm } from '../../sign-in/code/code-form';
import { Back } from '../back';
import { sendNewEmailAgain, sendProofAgain, tryNewEmail, tryProof } from './actions';
import { pathOf } from './paths';

/** Where the code to prove who they are is typed. */
export function ProveCode({ purpose, email }: { purpose: Purpose; email: string }) {
  const t = useTranslations('WaysIn');
  return (
    <TypeCode
      sentTo={t.rich(purpose === 'change-email' ? 'toChange' : 'toLink', { email, strong })}
      tryCode={tryProof.bind(null, purpose)}
      sendAgain={sendProofAgain.bind(null, purpose)}
    >
      <Link href={pathOf[purpose]}>{t('otherWay')}</Link>
    </TypeCode>
  );
}

/** Where the code to the new address is typed. */
export function NewEmailCode({ email }: { email: string }) {
  const t = useTranslations('WaysIn');
  const code = useTranslations('Code');
  return (
    <TypeCode sentTo={t.rich('toNew', { email, strong })} tryCode={tryNewEmail} sendAgain={sendNewEmailAgain}>
      <Link href={pathOf['change-email']}>{code('otherEmail')}</Link>
    </TypeCode>
  );
}

type Props = { sentTo: React.ReactNode } & Pick<React.ComponentProps<typeof CodeForm>, 'tryCode' | 'sendAgain' | 'children'>;

function TypeCode({ sentTo, ...form }: Props) {
  const t = useTranslations('Code');
  const ways = useTranslations('WaysIn');
  return (
    <>
      <Back />
      <h1>{t('title')}</h1>
      <p>{sentTo}</p>
      <CodeForm {...form} problems={{ 'few-left': ways('few-left'), 'none-left': ways('none-left') }} />
    </>
  );
}

const strong = (words: React.ReactNode) => <strong>{words}</strong>;

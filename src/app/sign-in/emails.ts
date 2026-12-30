import { getTranslations } from 'next-intl/server';
import { after } from 'next/server';
import { appAuth } from '@/auth/app';
import { NotSent, sendEmail } from '@/mail/app';
import type { ChangeMail } from '@/operations/change-email';
import type { CodeMail } from '@/operations/sign-in';
import { publicUrl } from '@/public-url';
import { noteServerError } from '@/server-error';
import { connectedAisPath } from '../settings/connected-ais/path';
import { linkPath } from './steps';

/**
 * Sends codes, in the language of the page, which is the one the person is reading. Each email says what its code
 * is for, so that nobody gives one away believing that it is for something else.
 */
export function emailCode(purpose: 'sign-in' | 'change-email' | 'link-google' | 'new-email'): CodeMail['sendCode'] {
  return async (to, { code, pass }) => {
    const t = await getTranslations('CodeEmail');
    const link = `${publicUrl()}${linkPath}?${new URLSearchParams({ pass })}`;
    const text = [t(`${purpose}.text`, { code, settings: settings() }), t('tooMany', { link })].join('\n\n');
    await sendEmail({ to, subject: t(`${purpose}.subject`, { code }), text: `${text}\n` });
  };
}

/** Tells an address that it no longer opens an account. The Connected AIs stay, so it leads to their list. */
export const emailChanged: ChangeMail['emailChanged'] = async ({ email, publicName, opensWithGoogle }) => {
  const t = await getTranslations('EmailChangedEmail');
  const google = String(opensWithGoogle && appAuth().offersGoogle);
  const links = { settings: settings(), ais: `${publicUrl()}${connectedAisPath}` };
  await sendEmail({ to: email, subject: t('subject'), text: t('text', { publicName, google, ...links }) });
};

/** Tells David, in Spanish, which is what he reads. */
export const almostOut: CodeMail['almostOut'] = async (percentage) => {
  const t = await getTranslations({ locale: 'es', namespace: 'AlmostOutEmail' });
  const to = process.env.ALERT_EMAIL;
  if (!to) return console.warn(`${percentage}% of the emails of the day have been sent, and ALERT_EMAIL is not set`);
  await sendEmail({ to, subject: t('subject', { percentage }), text: t('text', { percentage }) });
};

/** Asks for a code, for a page that says the same whether the work was not done or the email could not leave. */
export async function orNotSent<Answer>(send: () => Promise<Answer | 'no-work'>): Promise<Exclude<Answer, 'no-work'> | 'not-sent'> {
  try {
    const answer = await send();
    return answer === 'no-work' ? 'not-sent' : (answer as Exclude<Answer, 'no-work'>);
  } catch (error) {
    if (error instanceof NotSent) return 'not-sent';
    throw error;
  }
}

/** What fails here has already been written in the logs, and there is nobody waiting to be told. */
export function afterAnswering(run: () => Promise<void>): void {
  after(() =>
    run().catch((error: unknown) => {
      if (error instanceof NotSent) return;
      // Next.js writes it in the logs, and does not count it as an error of the request.
      noteServerError();
      throw error;
    }),
  );
}

const settings = () => `${publicUrl()}/settings`;

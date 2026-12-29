import { getTranslations } from 'next-intl/server';
import { after } from 'next/server';
import { appAuth, publicUrl } from '@/auth/app';
import { sendEmail } from '@/mail/app';
import type { ChangeMail } from '@/operations/change-email';
import type { CodeMail } from '@/operations/sign-in';
import { linkPath } from './steps';

/** An email that did not leave. Why is already in the logs. */
export class NotSent extends Error {}

/**
 * Sends codes, in the language of the page, which is the one the person is reading. Each email says what its code
 * is for, so that nobody gives one away believing that it is for something else.
 */
export function emailCode(purpose: 'sign-in' | 'change-email' | 'link-google' | 'new-email'): CodeMail['sendCode'] {
  return async (to, { code, pass }) => {
    const t = await getTranslations('CodeEmail');
    const link = `${publicUrl()}${linkPath}?${new URLSearchParams({ pass })}`;
    const text = [t(`${purpose}.text`, { code, settings: settings() }), t('tooMany', { link })].join('\n\n');
    await leaves({ to, subject: t(`${purpose}.subject`, { code }), text: `${text}\n` });
  };
}

/** Tells an address that it no longer opens an account. #47: link here to the Connected AIs, which stay. */
export const emailChanged: ChangeMail['emailChanged'] = async ({ email, publicName, opensWithGoogle }) => {
  const t = await getTranslations('EmailChangedEmail');
  const google = String(opensWithGoogle && appAuth().offersGoogle);
  await leaves({ to: email, subject: t('subject'), text: t('text', { publicName, google, settings: settings() }) });
};

/** Tells David, in Spanish, which is what he reads. */
export const almostOut: CodeMail['almostOut'] = async (percentage) => {
  const t = await getTranslations({ locale: 'es', namespace: 'AlmostOutEmail' });
  const to = process.env.ALERT_EMAIL;
  if (!to) return console.warn(`${percentage}% of the emails of the day have been sent, and ALERT_EMAIL is not set`);
  await leaves({ to, subject: t('subject', { percentage }), text: t('text', { percentage }) });
};

/** What fails here has already been written in the logs, and there is nobody waiting to be told. */
export function afterAnswering(run: () => Promise<void>): void {
  after(() =>
    run().catch((error: unknown) => {
      if (!(error instanceof NotSent)) throw error;
    }),
  );
}

const settings = () => `${publicUrl()}/settings`;

async function leaves(email: Parameters<typeof sendEmail>[0]): Promise<void> {
  try {
    await sendEmail(email);
  } catch (error) {
    // The whole error may carry the address, which never goes to the logs.
    const { code: reason = 'unknown', responseCode = '' } = error as { code?: string; responseCode?: number };
    console.error('An email could not be sent:', reason, responseCode);
    throw new NotSent();
  }
}

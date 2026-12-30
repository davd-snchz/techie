import { createTransport } from 'nodemailer';
import { noteServerError } from '@/server-error';

/** The server has not said that it takes the email. Why is already in the logs. */
export class NotSent extends Error {}

/** Sends an email through the SMTP server of `SMTP_URL`, whichever it is. If it does not leave, it throws `NotSent`. */
export async function sendEmail(email: { to: string; subject: string; text: string }): Promise<void> {
  const { SMTP_URL: url, MAIL_FROM: from } = process.env;
  if (!url || !from) throw new Error('SMTP_URL and MAIL_FROM must be set');

  const seconds = 1000;
  const transport = createTransport({ url, connectionTimeout: 10 * seconds, greetingTimeout: 10 * seconds, socketTimeout: 20 * seconds });
  try {
    await transport.sendMail({ from, to: { name: '', address: email.to }, subject: email.subject, text: email.text });
  } catch (error) {
    // The whole error may carry the address, which never goes to the logs.
    const { code: reason = 'unknown', responseCode = '', command } = error as { code?: string; responseCode?: number; command?: string };
    console.error('An email could not be sent:', reason, responseCode);
    // An address that is refused is a mistake of whoever wrote it. Anything else leaves people without codes.
    if (reason !== 'EENVELOPE' || command === 'MAIL FROM') noteServerError();
    throw new NotSent();
  }
}

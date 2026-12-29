import { createTransport } from 'nodemailer';

/** Sends an email through the SMTP server of `SMTP_URL`, whichever it is. */
export async function sendEmail(email: { to: string; subject: string; text: string }): Promise<void> {
  const { SMTP_URL: url, MAIL_FROM: from } = process.env;
  if (!url || !from) throw new Error('SMTP_URL and MAIL_FROM must be set');

  const seconds = 1000;
  const transport = createTransport({ url, connectionTimeout: 10 * seconds, greetingTimeout: 10 * seconds, socketTimeout: 20 * seconds });
  await transport.sendMail({ from, to: { name: '', address: email.to }, subject: email.subject, text: email.text });
}

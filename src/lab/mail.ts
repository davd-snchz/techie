import { createTransport } from 'nodemailer';

export async function sendCode(email: string, code: string): Promise<void> {
  const url = process.env.SMTP_URL;
  if (!url) throw new Error('SMTP_URL is not set');
  await createTransport(url).sendMail({
    from: 'Techie lab <lab@techie.test>',
    to: email,
    subject: `${code} is your Techie code`,
    text: `Your code is ${code}. It lasts 10 minutes and works once.`,
  });
}

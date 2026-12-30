import { createTranslator } from 'next-intl';
import { codeSettingsIn } from '@/auth/code-settings';
import { now as clock } from '@/clock';
import type { Database } from '@/database/client';
import { sendEmail } from '@/mail/app';
import { deleteUnusedAccounts, warnUnusedAccounts, type AccountWarning } from '@/operations/unused-accounts';
import { publicUrl } from '@/public-url';
import { calendarDay, dayInWords } from '@/rules/day';
import { signInPath } from '@/rules/return-path';
import en from '../../messages/en.json' with { type: 'json' };
import es from '../../messages/es.json' with { type: 'json' };

const messages = { en, es };

/** Deletes the accounts that nobody uses, and warns the ones that will be next. */
export async function unusedAccounts(database: Database, now: Date): Promise<string> {
  const deleted = await deleteUnusedAccounts(database, now);
  const { warned, notSent } = await warnUnusedAccounts({ database, codes: codeSettingsIn(process.env) }, warn, now);
  return `${deleted} deleted, ${warned} warned, ${notSent} emails not sent`;
}

/** Written in the language of the person, with the days of their time zone. */
async function warn({ email, language, timeZone, lastUsedAt, deletedFrom }: AccountWarning): Promise<Date> {
  const t = createTranslator({ locale: language, messages: messages[language], namespace: 'UnusedAccountEmail' });
  const day = (moment: Date) => dayInWords(calendarDay(moment, timeZone), language);
  const words = { day: day(deletedFrom), lastUse: day(lastUsedAt), link: `${publicUrl()}${signInPath}` };
  await sendEmail({ to: email, subject: t('subject', words), text: t('text', words) });
  return clock();
}

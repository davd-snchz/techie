import { createTranslator } from 'next-intl';
import { reportsPath } from '@/app/administrator/path';
import { codeSettingsIn } from '@/auth/code-settings';
import type { Database } from '@/database/client';
import { sendEmail } from '@/mail/app';
import { sendReportsSummary, type ReportsSummary } from '@/operations/reports-summary';
import { publicUrl } from '@/public-url';
import { signInPath } from '@/rules/return-path';
import en from '../../messages/en.json' with { type: 'json' };
import es from '../../messages/es.json' with { type: 'json' };

const messages = { en, es };

/** Tells the Administrator how many reported Posts wait, if there are any. */
export async function reportsSummary(database: Database, now: Date): Promise<string> {
  const { waiting, sent, notSent } = await sendReportsSummary({ database, codes: codeSettingsIn(process.env) }, tell, now);
  return `${waiting} Posts to review, ${sent} emails sent, ${notSent} not sent`;
}

/** Leads through sign-in, because without a session the list answers that it does not exist. */
async function tell({ email, language, waiting }: ReportsSummary): Promise<void> {
  const t = createTranslator({ locale: language, messages: messages[language], namespace: 'Reports.summaryEmail' });
  const link = `${publicUrl()}${signInPath}?next=${reportsPath}`;
  await sendEmail({ to: email, subject: t('subject', { waiting }), text: t('text', { waiting, link }) });
}

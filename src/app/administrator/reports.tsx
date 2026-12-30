import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { blockedAccounts, reportedPosts, type BlockedAccount, type ReportedPost } from '@/operations/administrator';
import type { Viewer } from '../feed/viewer';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Back } from '../settings/back';
import { BlockedAccountList, ReportedPostList } from './lazy-list';
import { answers, type Answer } from './path';
import styles from './reports.module.css';

/** What people have reported and who is blocked, for the Administrator. For anyone else, and without a session, this address does not exist. */
export async function ReportsPage({ answer }: { answer: unknown }) {
  const person = await currentPerson();
  const reported = person && (await reportedPosts(appDatabase(), person));
  const blocked = person && (await blockedAccounts(appDatabase(), person));
  if (!reported || !blocked) notFound();
  return (
    // The browser of anyone else is never sent these words: see `layout.tsx`.
    <NextIntlClientProvider messages={await getMessages()}>
      <Reports reported={reported} blocked={blocked} viewer={{ now: now(), timeZone: person.timeZone }} answer={answers.find((one) => one === answer)} />
    </NextIntlClientProvider>
  );
}

type Props = { reported: ReportedPost[]; blocked: BlockedAccount[]; viewer: Viewer; answer: Answer | undefined };

function Reports({ reported, blocked, viewer, answer }: Props) {
  const t = useTranslations('Reports');
  return (
    <Shell at="settings" foot={false}>
      <main className={styles.reports}>
        <Back />
        <header className={styles.header}>
          <h1>{t('title')}</h1>
          {reported.length > 0 && <p className={styles.count}>{t('toReview', { count: reported.length })}</p>}
        </header>
        {answer && (
          <p role="status" className={styles.answer}>
            {t(`answers.${answer}`)}
          </p>
        )}
        {reported.length === 0 ? <p>{t('none')}</p> : <ReportedPostList reported={reported} viewer={viewer} />}
        {blocked.length > 0 && (
          <section aria-labelledby="blocked-accounts" className={styles.accounts}>
            <h2 id="blocked-accounts">{t('blockedAccounts')}</h2>
            <BlockedAccountList blocked={blocked} viewer={viewer} />
          </section>
        )}
      </main>
    </Shell>
  );
}

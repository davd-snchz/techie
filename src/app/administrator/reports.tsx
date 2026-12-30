import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { reportedPosts, type ReportedPost } from '@/operations/administrator';
import type { Viewer } from '../feed/viewer';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Back } from '../settings/back';
import { ReportedPostList } from './lazy-list';
import styles from './reports.module.css';

const answers = ['deleted', 'dismissed', 'changed', 'gone'] as const;

/** What people have reported, for the Administrator. For anyone else, and without a session, this address does not exist. */
export async function ReportsPage({ answer }: { answer: unknown }) {
  const person = await currentPerson();
  const reported = person && (await reportedPosts(appDatabase(), person));
  if (!reported) notFound();
  return (
    // The browser of anyone else is never sent these words: see `layout.tsx`.
    <NextIntlClientProvider messages={await getMessages()}>
      <Reports reported={reported} viewer={{ now: now(), timeZone: person.timeZone }} answer={answers.find((one) => one === answer)} />
    </NextIntlClientProvider>
  );
}

function Reports({ reported, viewer, answer }: { reported: ReportedPost[]; viewer: Viewer; answer: (typeof answers)[number] | undefined }) {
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
      </main>
    </Shell>
  );
}

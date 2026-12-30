import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { reasons } from '@/rules/report';
import { described } from '../../preview';
import { ContactAddress } from '../../privacy/contact-address';
import parts from '../../privacy/page.module.css';
import { Shell } from '../../shell';
import { BackLink } from '../../ui/back-link';

export default async function FeedRulesPage() {
  // `next build` does not know where to write to whoever runs Techie.
  await connection();
  return <FeedRules />;
}

/** It only says what is done today: whatever changes what the Administrator can do, or how, changes this page too. */
function FeedRules() {
  const t = useTranslations('FeedRules');
  const report = useTranslations('Report');
  return (
    <Shell at="feed" slim>
      <BackLink href="/feed">{t('feed')}</BackLink>
      <h1>{t('title')}</h1>
      <p>{t('anyone')}</p>
      <section className={parts.part}>
        <h2>{t('publish')}</h2>
        <p>{t('whatFits')}</p>
      </section>
      <section className={parts.part}>
        <h2>{t('delete')}</h2>
        <p>{t('whyDeleted')}</p>
        <ul>
          {reasons.map((reason) => (
            <li key={reason}>{reason === 'other' ? t('otherReason') : report(`reasons.${reason}`)}</li>
          ))}
        </ul>
      </section>
      <section className={parts.part}>
        <h2>{t('who')}</h2>
        <p>{t('aPerson')}</p>
        <p>{t('block')}</p>
        <p>{t('told')}</p>
      </section>
      <section className={parts.part}>
        <h2>{t('disagree')}</h2>
        <p>{t.rich('write', { email: () => <ContactAddress /> })}</p>
      </section>
    </Shell>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('FeedRules');
  return described({ language: await getLocale(), title: `${t('title')} · Techie`, description: t('whatFits'), path: '/feed/rules' });
}

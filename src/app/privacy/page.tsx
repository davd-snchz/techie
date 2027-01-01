import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { connection } from 'next/server';
import { appAuth } from '@/auth/app';
import { Shell } from '../shell';
import { ContactAddress } from './contact-address';
import { controller } from './controller';
import styles from './page.module.css';

export default async function PrivacyPage() {
  // `next build` does not know who runs Techie.
  await connection();
  return <Privacy name={controller().name} google={appAuth().offersGoogle} backups={!!process.env.BACKUPS} />;
}

/** It only says what is true today: whatever changes what is kept, or who sees it, changes this page too. */
function Privacy({ name, google, backups }: { name: string; google: boolean; backups: boolean }) {
  const t = useTranslations('Privacy');
  const address = () => <ContactAddress />;
  return (
    <Shell slim>
      <h1>{t('title')}</h1>
      <p className={styles.controller}>{t.rich('controller', { name, email: address })}</p>
      <p>{t('mailbox')}</p>
      <section className={styles.part}>
        <h2>{t('kept')}</h2>
        <ul>
          <li>{t('account')}</li>
          {google && <li>{t('google')}</li>}
          <li>{t('settings')}</li>
          <li>{t('opportunities')}</li>
          <li>{t('posts')}</li>
          <li>{t('upvotes')}</li>
          <li>{t('reports')}</li>
          <li>{t('notices')}</li>
          <li>{t('sessions')}</li>
          <li>{t('connectedAis')}</li>
          <li>{t('codes')}</li>
        </ul>
        <p>{t('needed')}</p>
        <p>{t('basis')}</p>
      </section>
      <section className={styles.part}>
        <h2>{t('seen')}</h2>
        <p>{t('whoSees')}</p>
        <dl>
          <dt>Cloudflare</dt>
          <dd>{t('cloudflare')}</dd>
          <dt>Resend</dt>
          <dd>{t('resend')}</dd>
          {backups && (
            <>
              <dt>Backblaze</dt>
              <dd>{t('backblaze')}</dd>
            </>
          )}
        </dl>
        <p>{t('outsideEurope')}</p>
        <p>{t('yourAi')}</p>
        <p>{t.rich('feedRules', { rules: (words) => <Link href="/feed/rules">{words}</Link> })}</p>
      </section>
      <section className={styles.part}>
        <h2>{t('cookies')}</h2>
        <p>{t('onlyNeeded')}</p>
        <p>{t('inTheTab')}</p>
      </section>
      <section className={styles.part}>
        <h2>{t('leaving')}</h2>
        <p>{t.rich('inSettings', { settings: (words) => <Link href="/settings">{words}</Link> })}</p>
        <p>{t('deleting')}</p>
        {backups && <p>{t('inBackups')}</p>}
        <p>{t('unused')}</p>
      </section>
      <section className={styles.part}>
        <h2>{t('rights')}</h2>
        <p>{t.rich('whatYouCanAsk', { email: address })}</p>
        <p>{t.rich('complain', { aepd: (words) => <a href="https://www.aepd.es">{words}</a> })}</p>
      </section>
    </Shell>
  );
}

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { mcpAddress } from '@/auth/connected-ais';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { connectedAis, type ConnectedAi } from '@/operations/connected-ais';
import { publicUrl } from '@/public-url';
import { calendarDay, clockTime, dayInWords } from '@/rules/day';
import { personOrSignIn } from '../../person';
import { Shell } from '../../shell';
import { Back } from '../back';
import { Copy } from './copy';
import { ConnectedAiList } from './list';
import styles from './page.module.css';
import { Steps } from './steps';

export default async function ConnectedAisPage() {
  const person = await personOrSignIn();
  const ais = await connectedAis(appDatabase(), person, now());
  return <ConnectedAis ais={ais} timeZone={person.timeZone} address={mcpAddress(publicUrl())} />;
}

function ConnectedAis({ ais, timeZone, address }: { ais: ConnectedAi[]; timeZone: string; address: string }) {
  const t = useTranslations('ConnectedAis');
  return (
    <Shell at="settings" slim foot={false}>
      <Back />
      <h1>{t('title')}</h1>
      <p>{t('what')}</p>
      <ConnectedAiList
        ais={ais.map((ai) => ({ id: ai.id, name: ai.name ?? t('unnamed'), facts: <Facts ai={ai} timeZone={timeZone} /> }))}
      />
      <section className={styles.connect}>
        <h2>{t('connect')}</h2>
        <p>{t('how')}</p>
        <Copy text={address} label={t('copyAddress')} />
        <p>{t('choose')}</p>
        <Steps address={address} />
        <p className={styles.note}>{t('lasts')}</p>
      </section>
    </Shell>
  );
}

function Facts({ ai: { goesTo, connectedAt, lastUsedAt }, timeZone }: { ai: ConnectedAi; timeZone: string }) {
  const t = useTranslations('ConnectedAis');
  const language = useLocale();
  const format = useFormatter();
  const strong = (words: React.ReactNode) => <strong>{words}</strong>;
  const moment = (when: Date) => ({ day: dayInWords(calendarDay(when, timeZone), language), time: clockTime(when, timeZone) });
  const places = [...goesTo.sites, ...(goesTo.onDevice ? [t('program')] : [])];

  return (
    <>
      <p>{t.rich('goesTo', { places: () => format.list(places.map((place) => <strong key={place}>{place}</strong>)) })}</p>
      {goesTo.describedAt && <p>{t.rich('describedAt', { domain: goesTo.describedAt, strong })}</p>}
      <p className={styles.note}>{t('connected', moment(connectedAt))}</p>
      <p className={styles.note}>{t('lastUsed', moment(lastUsedAt))}</p>
    </>
  );
}

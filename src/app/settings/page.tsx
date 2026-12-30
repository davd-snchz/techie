import { useTranslations } from 'next-intl';
import { headers } from 'next/headers';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { connectedAis } from '@/operations/connected-ais';
import { devices, type SignedInDevice } from '@/operations/devices';
import { opensWithGoogle } from '@/operations/google-trip';
import type { Person } from '@/operations/sign-in';
import { landingPath } from '@/rules/language';
import { dayOrNightChoices } from '@/rules/day-or-night';
import { LanguageSwitch } from '../language-switch';
import { personOrSignIn } from '../person';
import { Shell } from '../shell';
import { TimeZoneOptions } from '../time-zone-options';
import { Choice } from '../ui/choice';
import { ButtonLink } from '../ui/button-link';
import { chooseDayOrNight } from './actions';
import { connectedAisPath } from './connected-ais/path';
import { Devices } from './devices';
import { NameForm } from './name-form';
import styles from './page.module.css';
import { TimeZoneForm } from './time-zone-form';
import { YourData } from './your-data';

export default async function SettingsPage({ searchParams }: PageProps<'/settings'>) {
  const person = await personOrSignIn();
  const asked = await headers();
  const google = !appAuth().offersGoogle ? 'other' : (await opensWithGoogle(appAuth(), asked)) ? 'linked' : 'possible';
  const ais = (await connectedAis(appDatabase(), person, now())).length;
  return (
    <Settings person={person} google={google} ais={ais} devices={(await devices(appAuth(), asked)) ?? []} done={(await searchParams).done} />
  );
}

type Props = {
  person: Person;
  /** Whether Google opens the account, or could. It is `other` where Techie does not offer it. */
  google: 'linked' | 'possible' | 'other';
  /** How many are connected. */
  ais: number;
  devices: SignedInDevice[];
  /** What has just been changed in another page. */
  done: unknown;
};

function Settings({ person, google, ais, devices, done }: Props) {
  const t = useTranslations('Settings');
  return (
    // Without the foot, which would offer the language a second time.
    <Shell at="settings" slim foot={false}>
      <h1>{t('title')}</h1>
      <NameForm publicName={person.publicName} />
      <section className={styles.setting}>
        <h2>{t('email')}</h2>
        <p className={styles.email}>{person.email}</p>
        {done === 'email' && <p role="status">{t('emailChanged')}</p>}
        <p className={styles.note}>{t('recovery', { second: google })}</p>
        <div>
          <ButtonLink href="/settings/email">{t('changeEmail')}</ButtonLink>
        </div>
      </section>
      {google !== 'other' && (
        <section className={styles.setting}>
          <h2>{t('google')}</h2>
          {done === 'google' ? (
            <p role="status">{t('googleNowLinked')}</p>
          ) : (
            <p className={styles.note}>{t(google === 'linked' ? 'googleLinked' : 'googleNotLinked')}</p>
          )}
          <div>
            <ButtonLink href="/settings/google">{t(google === 'linked' ? 'linkAnother' : 'linkGoogle')}</ButtonLink>
          </div>
        </section>
      )}
      <section className={styles.setting}>
        <h2>{t('language')}</h2>
        <LanguageSwitch />
      </section>
      <section className={styles.setting}>
        <h2>{t('dayOrNight')}</h2>
        <Choice
          label={t('dayOrNight')}
          name="dayOrNight"
          options={dayOrNightChoices.map((choice) => ({ value: choice, words: t(choice) }))}
          current={person.dayOrNight}
          action={chooseDayOrNight}
        />
        <p className={styles.note}>{t('byViewMeans')}</p>
      </section>
      <TimeZoneForm timeZone={person.timeZone}>
        <TimeZoneOptions chosen={[person.timeZone]} />
      </TimeZoneForm>
      <section className={styles.setting}>
        <h2>{t('opportunities')}</h2>
        <div>
          <ButtonLink href="/settings/discarded">{t('discarded')}</ButtonLink>
        </div>
      </section>
      <section className={`${styles.setting} ${styles.onPhone}`}>
        <h2>{t('posts')}</h2>
        <div>
          <ButtonLink href="/feed/mine">{t('myPosts')}</ButtonLink>
        </div>
      </section>
      <section className={styles.setting}>
        <h2>{t('connectedAis')}</h2>
        <p className={styles.note}>{t('aisConnected', { count: ais })}</p>
        <div>
          <ButtonLink href={connectedAisPath}>{t('aisLink', { count: ais })}</ButtonLink>
        </div>
      </section>
      <Devices devices={devices} timeZone={person.timeZone} />
      <YourData />
      <section className={styles.setting}>
        <h2>Techie</h2>
        <div>
          <ButtonLink href={landingPath(person.language)}>{t('whatTechieIs')}</ButtonLink>
        </div>
      </section>
    </Shell>
  );
}

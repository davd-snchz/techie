import { useTranslations } from 'next-intl';
import { headers } from 'next/headers';
import { appAuth } from '@/auth/app';
import { devices, type SignedInDevice } from '@/operations/devices';
import { opensWithGoogle } from '@/operations/google-trip';
import type { Person } from '@/operations/sign-in';
import { dayOrNightChoices } from '@/rules/day-or-night';
import { placeOf, timeZones } from '@/rules/time-zone';
import { LanguageSwitch } from '../language-switch';
import { personOrSignIn } from '../person';
import { Shell } from '../shell';
import { Choice } from '../ui/choice';
import { ButtonLink } from '../ui/button-link';
import { chooseDayOrNight } from './actions';
import { Devices } from './devices';
import { NameForm } from './name-form';
import styles from './page.module.css';
import { TimeZoneForm } from './time-zone-form';
import { YourData } from './your-data';

export default async function SettingsPage({ searchParams }: PageProps<'/settings'>) {
  const person = await personOrSignIn();
  const asked = await headers();
  const google = !appAuth().offersGoogle ? 'other' : (await opensWithGoogle(appAuth(), asked)) ? 'linked' : 'possible';
  return <Settings person={person} google={google} devices={(await devices(appAuth(), asked)) ?? []} done={(await searchParams).done} />;
}

type Props = {
  person: Person;
  /** Whether Google opens the account, or could. It is `other` where Techie does not offer it. */
  google: 'linked' | 'possible' | 'other';
  devices: SignedInDevice[];
  /** What has just been changed in another page. */
  done: unknown;
};

function Settings({ person, google, devices, done }: Props) {
  const t = useTranslations('Settings');
  return (
    // Without the foot, which would offer the language a second time.
    <Shell slim foot={false}>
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
        <TimeZoneOptions current={person.timeZone} />
      </TimeZoneForm>
      <section className={styles.setting}>
        <h2>{t('opportunities')}</h2>
        <div>
          <ButtonLink href="/settings/discarded">{t('discarded')}</ButtonLink>
        </div>
      </section>
      <Devices devices={devices} timeZone={person.timeZone} />
      <YourData />
    </Shell>
  );
}

function TimeZoneOptions({ current }: { current: string }) {
  const t = useTranslations('Settings.regions');
  return timeZones(current).map(({ region, zones }) => (
    <optgroup key={region} label={isNamed(region) ? t(region) : t('other')}>
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {placeOf(zone)}
        </option>
      ))}
    </optgroup>
  ));
}

const named = ['Africa', 'America', 'Antarctica', 'Arctic', 'Asia', 'Atlantic', 'Australia', 'Europe', 'Indian', 'Pacific'] as const;
const isNamed = (region: string): region is (typeof named)[number] => named.some((name) => name === region);

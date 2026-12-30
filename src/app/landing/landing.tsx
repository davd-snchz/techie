import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { preload } from 'react-dom';
import { now } from '@/clock';
import { publicUrl } from '@/public-url';
import { surfaceOf, type Surface } from '@/rules/day-or-night';
import { landingPath, languages, type Language } from '@/rules/language';
import { signInPath } from '@/rules/return-path';
import { currentPerson } from '../person';
import { described } from '../preview';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { AiPart } from './ai-part';
import { ExampleGalaxy } from './example-galaxy';
import { ExampleTimeline } from './example-timeline';
import { FeedPart } from './feed-part';
import styles from './landing.module.css';

/** Those of the largest words, from `fonts.css`. */
const fonts = [
  new URL('@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', import.meta.url).href,
  new URL('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', import.meta.url).href,
];

/** What Techie is, at the address of a language. Whoever has an account finds it in their own. */
export async function LandingAt({ language }: { language: Language }) {
  const person = await currentPerson();
  if (person && person.language !== language) redirect(landingPath(person.language));
  return <Landing signedIn={!!person} ofTheGalaxy={surfaceOf(person?.dayOrNight ?? 'by-view', 'night')} />;
}

/** Search engines find each language at its own address, and at `/` whoever asks for another one. */
export async function landingMetadata(language: Language): Promise<Metadata> {
  const t = await getTranslations({ locale: language, namespace: 'FirstPage' });
  const at = (path: string) => publicUrl() + path;
  const title = `Techie · ${t.markup('line', { then: (words) => words, end: (words) => words })}`;
  return {
    ...(await described({ language, title, description: t('purpose'), path: landingPath(language) })),
    alternates: {
      canonical: at(landingPath(language)),
      languages: { ...Object.fromEntries(languages.map((one) => [one, at(landingPath(one))])), 'x-default': at('/') },
    },
  };
}

/** Only what exists is announced: each part comes here with what it is about. */
function Landing({ signedIn, ofTheGalaxy }: { signedIn: boolean; ofTheGalaxy: Surface }) {
  // It is the first page that most people open. Without waiting for the styles to ask for them, its words do not move.
  for (const font of fonts) preload(font, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const t = useTranslations('FirstPage');
  const moment = now().toISOString();
  return (
    <Shell signIn>
      <main className={styles.landing}>
        <section className={styles.what}>
          <h1>{t.rich('line', { then: (words) => <span>{words}</span>, end: (words) => <span className={styles.end}>{words}</span> })}</h1>
          <div>
            <p>{t('purpose')}</p>
            <Start signedIn={signedIn} />
          </div>
        </section>
        <ExampleTimeline now={moment} />
        <ExampleGalaxy now={moment} surface={ofTheGalaxy} />
        <AiPart now={moment} />
        <FeedPart now={moment} />
        <Start signedIn={signedIn} />
      </main>
    </Shell>
  );
}

/** The buttons, which are at the top and at the end. */
function Start({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations('FirstPage');
  return (
    <div className={styles.buttons}>
      <ButtonLink main href={signedIn ? '/' : signInPath}>
        {t(signedIn ? 'toTimeline' : 'start')}
      </ButtonLink>
      <ButtonLink href="/feed">{t('seeFeed')}</ButtonLink>
    </div>
  );
}

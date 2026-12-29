import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { timelineOpportunities, type Opportunity } from '@/operations/opportunities';
import { surfaceOf } from '@/rules/day-or-night';
import { dayInWords } from '@/rules/day';
import { armOf, mostStars } from '@/rules/galaxy';
import { inOrder, type Ahead } from '@/rules/who-speaks-first';
import { personOrSignIn } from '../person';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import { timeLeftInText } from '../ui/time-left';
import unseen from '../ui/unseen.module.css';
import { Galaxy } from './galaxy';
import styles from './galaxy.module.css';

/** How the view is, unless the person has chosen one for all. */
const ofTheGalaxy = 'night';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Navigation');
  return { title: `${t('galaxy')} · Techie` };
}

/**
 * The same Opportunities as the Timeline, as Stars around the Black Hole. It stays in its place, with the Star that
 * is selected, under the layer of an Opportunity, which has its own address.
 */
export default async function GalaxyLayout({ children }: { children: React.ReactNode }) {
  const person = await personOrSignIn();
  const opportunities = await timelineOpportunities(appDatabase(), person);
  return (
    <>
      <OwnGalaxy ahead={inOrder(opportunities, now(), person.timeZone)} hasPassed={opportunities.length > 0} />
      {/* A layer is day or night like the view under it. */}
      <div data-surface={surfaceOf(person.dayOrNight, ofTheGalaxy)}>{children}</div>
    </>
  );
}

function OwnGalaxy({ ahead, hasPassed }: { ahead: Ahead<Opportunity>[]; hasPassed: boolean }) {
  const navigation = useTranslations('Navigation');
  const words = useTranslations('Opportunity');
  const status = useTranslations('Status');
  const language = useLocale();

  const seen = ahead.slice(0, mostStars).map(({ opportunity: { id, title, category, status }, next }) => ({
    star: { id, title, arm: armOf(category), name: next.name, daysLeft: next.daysLeft, urgent: next.urgent, count: timeLeftInText(words, next) },
    applied: status === 'applied',
    date: dayInWords(next.day, language) + (next.time ? `, ${next.time}` : ''),
  }));

  return (
    <Shell at="galaxy" ofTheView={ofTheGalaxy} full foot={false}>
      <main className={styles.stage}>
        <h1 className={unseen.unseen}>{navigation('galaxy')}</h1>
        <Galaxy stars={seen.map(({ star }) => star)} total={ahead.length} />
        {ahead.length === 0 && <Empty hasPassed={hasPassed} />}
        {/* The drawing says nothing to a screen reader. */}
        <ol className={unseen.unseen}>
          {seen.map(({ star: { id, title, count }, applied, date }) => (
            <li key={id}>
              {applied && `${status('applied')}. `}
              {title}. {count}. {date}
            </li>
          ))}
        </ol>
      </main>
    </Shell>
  );
}

/** The same message as an empty Timeline. */
function Empty({ hasPassed }: { hasPassed: boolean }) {
  const t = useTranslations('Timeline');
  const words = hasPassed ? 'allPassed' : 'nothing';
  return (
    <div className={styles.empty}>
      <p>
        <strong>{t(`${words}.title`)}</strong> {t(`${words}.add`)}
      </p>
      <ButtonLink main href="/opportunities/new">
        <Icon name="add" />
        {t('add')}
      </ButtonLink>
    </div>
  );
}

import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { timelineOpportunities, type Opportunity } from '@/operations/opportunities';
import { branchesOf, type Branch } from '@/rules/branches';
import { surfaceOf } from '@/rules/day-or-night';
import { armOf, mostStars } from '@/rules/galaxy';
import { nextToPass, whatPassed } from '@/rules/passed';
import { inOrder } from '@/rules/who-speaks-first';
import { personOrSignIn } from '../person';
import { Shell } from '../shell';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import { exactDate, timeLeftInText } from '../ui/time-left';
import unseen from '../ui/unseen.module.css';
import { over } from '../view';
import { Galaxy } from './galaxy';
import styles from './galaxy.module.css';
import { optionsCookie } from './options-cookie';
import type { Star, StarDate } from './star';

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
  const kept = (await cookies()).get(optionsCookie)?.value;
  return (
    <>
      <OwnGalaxy opportunities={opportunities} now={now()} timeZone={person.timeZone} kept={kept} />
      {/* A layer is day or night like the view under it. */}
      <div data-surface={surfaceOf(person.dayOrNight, ofTheGalaxy)}>{children}</div>
    </>
  );
}

type OwnProps = { opportunities: Opportunity[]; now: Date; timeZone: string; kept: string | undefined };

function OwnGalaxy({ opportunities, now, timeZone, kept }: OwnProps) {
  const navigation = useTranslations('Navigation');
  const words = useTranslations('Opportunity');
  const status = useTranslations('Status');
  const language = useLocale();
  const ahead = inOrder(opportunities, now, timeZone);

  const inWords = ({ date, isNext, begun }: Branch): StarDate => ({
    name: date.name,
    daysLeft: date.daysLeft,
    urgent: date.urgent,
    count: timeLeftInText(words, date, !isNext && !begun),
    exact: exactDate(date, language),
  });
  const stars = ahead.slice(0, mostStars).map((one): Star => {
    // Only what the Galaxy says travels to the browser.
    const { id, title, status, link, category, mode, place } = one.opportunity;
    const [next, ...others] = branchesOf(one, now, timeZone).map(inWords);
    return { ...next!, id, title, status, link, category, mode, place, arm: armOf(category), next: one.next, others };
  });

  const next = nextToPass(opportunities, now, timeZone);
  const passed = {
    ids: whatPassed(opportunities, now, timeZone).map(({ opportunity }) => opportunity.id),
    next: next && next.getTime() - now.getTime(),
  };

  return (
    <Shell at="galaxy" ofTheView={ofTheGalaxy} full foot={false}>
      <main className={styles.stage}>
        <h1 className={unseen.unseen}>{navigation('galaxy')}</h1>
        <Galaxy stars={stars} total={ahead.length} passed={passed} kept={kept} />
        {ahead.length === 0 && <Empty hasPassed={opportunities.length > 0} />}
        {/* The drawing says nothing to a screen reader. */}
        <ol className={unseen.unseen}>
          {stars.map((star) => (
            <li key={star.id}>
              {star.status === 'applied' && `${status('applied')}. `}
              {star.title}. {star.count}. {star.exact}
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
      <ButtonLink main href={over('/galaxy', '/opportunities/new')} scroll={false}>
        <Icon name="add" />
        {t('add')}
      </ButtonLink>
    </div>
  );
}

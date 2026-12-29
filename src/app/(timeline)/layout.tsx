import { useTranslations } from 'next-intl';
import { cookies } from 'next/headers';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { timelineOpportunities, type Opportunity } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import { branchesOf } from '@/rules/branches';
import { calendarDay } from '@/rules/day';
import { inOrder } from '@/rules/who-speaks-first';
import { currentPerson } from '../person';
import { Shell } from '../shell';
import { Today } from '../today';
import { EmptyTimeline } from './empty-timeline';
import unseen from '../ui/unseen.module.css';
import styles from './layout.module.css';
import { optionsCookie } from './options-cookie';
import { Timeline } from './timeline';

/** The front page. It stays in its place under the layer of an Opportunity, which has its own address. */
export default async function FrontPageLayout({ children }: { children: React.ReactNode }) {
  const person = await currentPerson();
  return (
    <>
      {person ? (
        <OwnTimeline
          person={person}
          opportunities={await timelineOpportunities(appDatabase(), person)}
          now={now()}
          optionsKept={(await cookies()).get(optionsCookie)?.value}
        />
      ) : (
        <FrontPage />
      )}
      {children}
    </>
  );
}

type OwnProps = { person: Person; opportunities: Opportunity[]; now: Date; optionsKept: string | undefined };

function OwnTimeline({ person: { timeZone }, opportunities, now, optionsKept }: OwnProps) {
  const t = useTranslations('Navigation');
  const limbs = inOrder(opportunities, now, timeZone).map(({ opportunity, ...ahead }) => {
    // Only what a branch says travels to the browser.
    const { id, title, status, link, category, mode, place } = opportunity;
    return {
      ...ahead,
      branches: branchesOf({ opportunity, ...ahead }, now, timeZone),
      opportunity: { id, title, status, link, category, mode, place },
    };
  });
  const today = <Today now={now.toISOString()} accountTimeZone={timeZone} />;

  return (
    <Shell at="timeline">
      <main className={styles.timeline}>
        <h1 className={unseen.unseen}>{t('timeline')}</h1>
        {limbs.length > 0 ? (
          <Timeline
            limbs={limbs}
            today={calendarDay(now, timeZone)}
            todayInWords={today}
            hasPassed={opportunities.length > limbs.length}
            optionsKept={optionsKept}
          />
        ) : (
          <EmptyTimeline today={today} hasPassed={opportunities.length > 0} />
        )}
      </main>
    </Shell>
  );
}

function FrontPage() {
  const t = useTranslations('FirstPage');
  return (
    <Shell signIn>
      <main className={styles.main}>
        <h1 className={styles.purpose}>{t('purpose')}</h1>
        <p className={styles.today}>
          <Today now={now().toISOString()} accountTimeZone={undefined} />
        </p>
      </main>
    </Shell>
  );
}

import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { comparableOpportunities } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import type { Comparable } from '@/rules/possible-duplicate';
import { OpportunityForm } from '../../../(timeline)/opportunities/opportunity-form';
import { DateZones } from '../../../(timeline)/opportunities/zones';
import { personOrSignIn } from '../../../person';
import { Layer } from '../../../ui/layer';
import { findSamePost, publishWritten } from '../../actions';
import { FeedView } from '../../feed-view';
import { amBlocked } from '../../own-block';
import { CannotBePublished } from '../preview';

/** Writes an Opportunity to publish it. It enters the Timeline too, so its possible duplicates there are said. */
export default async function PublishNewPage() {
  const person = await personOrSignIn();
  if (await amBlocked()) {
    return (
      <>
        <FeedView />
        <CannotBePublished under="/feed" why="blocked" />
      </>
    );
  }
  const others = await comparableOpportunities(appDatabase(), person);
  return (
    <>
      <FeedView />
      <WriteOne person={person} others={others} now={now()} />
    </>
  );
}

function WriteOne({ person: { publicName, timeZone }, others, now }: { person: Person; others: Comparable[]; now: Date }) {
  const t = useTranslations('Publish');
  return (
    <Layer title={t('title')} under="/feed" wide>
      <OpportunityForm
        save={publishWritten}
        to="publish"
        others={others}
        now={now}
        timeZone={timeZone}
        timeZones={<DateZones timeZone={timeZone} />}
        samePost={{ start: null, find: findSamePost }}
        intro={t('publicAndSaved', { name: publicName })}
      />
    </Layer>
  );
}

import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { originalOf, postOf, postWithLink } from '@/operations/feed';
import type { Opportunity } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import { isAhead } from '@/rules/post';
import { OpportunityForm } from '../../(timeline)/opportunities/opportunity-form';
import type { SamePost } from '../../(timeline)/opportunities/use-same-post';
import { DateZones } from '../../(timeline)/opportunities/zones';
import { Layer } from '../../ui/layer';
import { findSamePost, publishChosen } from '../actions';

type Props = { person: Person; opportunity: Opportunity; under: string };

/** The preview of a Post, which can be changed before publishing it. If it already has one, or is a copy of one, it goes there. */
export async function PublishPreview({ person, opportunity, under }: Props) {
  const moment = now();
  const already = (await postOf(appDatabase(), person, opportunity.id)) ?? (await originalOf(appDatabase(), person, opportunity, moment));
  if (already) redirect(`/feed/${already}`);
  if (!isAhead(opportunity, moment, person.timeZone)) return <CannotBePublished under={under} />;
  const same = await postWithLink(appDatabase(), person, opportunity.link, moment);
  return <Preview person={person} opportunity={opportunity} under={under} now={moment} same={same && { id: same.id, title: same.title }} />;
}

function Preview({ person: { publicName, timeZone }, opportunity, under, now, same }: Props & { now: Date; same: SamePost | null }) {
  const t = useTranslations('Publish');
  return (
    <Layer title={t('title')} under={under} wide>
      <OpportunityForm
        save={publishChosen.bind(null, opportunity.id)}
        filledWith={opportunity}
        to="publish"
        now={now}
        timeZone={timeZone}
        timeZones={<DateZones timeZone={timeZone} dates={opportunity} />}
        samePost={{ start: same, find: findSamePost }}
        intro={t('public', { name: publicName })}
      />
    </Layer>
  );
}

function CannotBePublished({ under }: { under: string }) {
  const t = useTranslations('Publish');
  return (
    <Layer title={t('title')} under={under}>
      <p>{t('passed')}</p>
    </Layer>
  );
}

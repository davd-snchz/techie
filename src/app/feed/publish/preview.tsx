import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { originalOf, postOf, postWithLink } from '@/operations/feed';
import type { Opportunity } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import { isAhead } from '@/rules/post';
import { OpportunityForm } from '../../(timeline)/opportunities/opportunity-form';
import { samePost, type SamePost } from '../../(timeline)/opportunities/same-post';
import { DateZones } from '../../(timeline)/opportunities/zones';
import { Layer } from '../../ui/layer';
import { findSamePost, publishChosen } from '../actions';
import { amBlocked } from '../own-block';

type Props = { person: Person; opportunity: Opportunity; under: string };

/** The preview of a Post, which can be changed before publishing it. If it already has one, or is a copy of one, it goes there. */
export async function PublishPreview({ person, opportunity, under }: Props) {
  const moment = now();
  const original = await originalOf(appDatabase(), person, opportunity, moment);
  const already = (await postOf(appDatabase(), person, opportunity.id)) ?? (original?.hidden ? null : original?.id);
  if (already) redirect(`/feed/${already}`);
  if (await amBlocked()) return <CannotBePublished under={under} why="blocked" />;
  if (!isAhead(opportunity, moment, person.timeZone)) return <CannotBePublished under={under} why="passed" />;
  if (original) return <CannotBePublished under={under} why="copy" />;
  const same = await postWithLink(appDatabase(), person, opportunity.link, moment);
  return <Preview person={person} opportunity={opportunity} under={under} now={moment} same={same && samePost(same)} />;
}

function Preview({ person: { publicName, timeZone }, opportunity, under, now, same }: Props & { now: Date; same: SamePost | null }) {
  const t = useTranslations('Publish');
  return (
    <Layer title={t('title')} under={under} wide>
      <OpportunityForm
        save={publishChosen.bind(null, opportunity.id)}
        filledWith={opportunity}
        own={opportunity.status}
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

/** Why it is not published: the Opportunity has passed, it is a copy of a Post that others cannot see now, or the account is blocked. */
export function CannotBePublished({ under, why }: { under: string; why: 'passed' | 'copy' | 'blocked' }) {
  const t = useTranslations('Publish');
  const form = useTranslations('OpportunityForm');
  return (
    <Layer title={t('title')} under={under}>
      <p>{why === 'blocked' ? form('blocked') : t(why)}</p>
    </Layer>
  );
}

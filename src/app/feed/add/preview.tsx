import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import type { Post } from '@/operations/feed';
import { comparableOpportunities } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import type { Comparable } from '@/rules/possible-duplicate';
import { DateZones } from '../../(timeline)/opportunities/zones';
import { Layer } from '../../ui/layer';
import { AddForm } from './add-form';

type Props = {
  person: Person;
  post: Post;
  /** Where the person was, and where that says that it was added. */
  under: string;
  doneAt: string;
};

/** The preview of the copy of a Post, which can be changed before adding it to the Timeline. */
export async function AddPreview(given: Props) {
  return <Preview {...given} others={await comparableOpportunities(appDatabase(), given.person)} now={now()} />;
}

function Preview({ person: { timeZone }, post, under, doneAt, others, now }: Props & { others: Comparable[]; now: Date }) {
  const t = useTranslations('AddPost');
  return (
    <Layer title={t('title')} under={under} wide>
      <AddForm
        post={post}
        doneAt={doneAt}
        others={others}
        now={now}
        timeZone={timeZone}
        timeZones={<DateZones timeZone={timeZone} dates={post} />}
        intro={t('yourCopy')}
      />
    </Layer>
  );
}

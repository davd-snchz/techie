import { useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { timelineOpportunities, type Opportunity } from '@/operations/opportunities';
import { whatPassed, type Passed } from '@/rules/passed';
import { personOrSignIn } from '../../person';
import { Layer } from '../../ui/layer';
import type { View } from '../../view';
import { PassedList } from './list';

/** The one list of what has passed, in a layer over the view that opens it, whose address is `under`. */
export async function WhatHasPassed({ under }: { under: View }) {
  const person = await personOrSignIn();
  const passed = whatPassed(await timelineOpportunities(appDatabase(), person), now(), person.timeZone);
  return <PassedLayer under={under} passed={passed} />;
}

function PassedLayer({ under, passed }: { under: View; passed: Passed<Opportunity>[] }) {
  const t = useTranslations('Passed');
  return (
    <Layer title={t('title')} under={under}>
      <PassedList passed={passed.map(({ opportunity: { id, title, status }, ...rest }) => ({ ...rest, opportunity: { id, title, status } }))} />
    </Layer>
  );
}

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { exampleOpportunities, type ExampleOpportunity } from '@/rules/example';
import { inOrder } from '@/rules/who-speaks-first';
import { useBrowserTimeZone } from '../browser-time-zone';

/** Where it is taken to be until the browser says its zone. Only the dates may change then, by a day. */
const untilKnown = 'Europe/Madrid';

/** The invented Opportunities with their words, in the order of who speaks first, for whoever looks. */
export function useExample(now: string) {
  const t = useTranslations('FirstPage');
  const timeZone = useBrowserTimeZone() ?? untilKnown;
  return useMemo(() => {
    const moment = new Date(now);
    /** The course is online. */
    const placeOf = (id: ExampleOpportunity['id']) => (id === 'course' ? null : t(`examples.${id}.place`));
    const invented = exampleOpportunities(moment, timeZone).map((one) => ({ ...one, title: t(`examples.${one.id}.title`), place: placeOf(one.id), link: null, invented: true as const }));
    return { now: moment, timeZone, ahead: inOrder(invented, moment, timeZone) };
  }, [now, timeZone, t]);
}

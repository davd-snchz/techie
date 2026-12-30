import type { useTranslations } from 'next-intl';
import { branchesOf, type Branch } from '@/rules/branches';
import { armOf } from '@/rules/galaxy';
import type { Language } from '@/rules/language';
import type { OpportunityDates } from '@/rules/opportunity';
import type { Ahead } from '@/rules/who-speaks-first';
import type { Shown } from '../(timeline)/opportunity-words';
import { exactDate, timeLeftInText } from '../ui/time-left';
import type { Star, StarDate } from './star';

type Seen = {
  now: Date;
  timeZone: string;
  /** Those of `Opportunity`. */
  words: ReturnType<typeof useTranslations<'Opportunity'>>;
  language: Language;
};

/** What the Galaxy says of an Opportunity, and nothing else of it. */
export function starOf(ahead: Ahead<Shown & OpportunityDates>, { now, timeZone, words, language }: Seen): Star {
  const inWords = ({ date, isNext, begun }: Branch): StarDate => ({
    name: date.name,
    daysLeft: date.daysLeft,
    urgent: date.urgent,
    count: timeLeftInText(words, date, !isNext && !begun),
    exact: exactDate(date, language),
  });
  const { id, title, status, link, category, mode, place, invented } = ahead.opportunity;
  const [next, ...others] = branchesOf(ahead, now, timeZone).map(inWords);
  return { ...next!, id, title, status, link, category, mode, place, invented, arm: armOf(category), next: ahead.next, others };
}

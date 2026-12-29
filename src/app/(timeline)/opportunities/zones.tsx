import { useTranslations } from 'next-intl';
import { hasTime } from '@/rules/exact-date';
import type { OpportunityDates } from '@/rules/opportunity';
import { anywhereOnEarth } from '@/rules/time-zone';
import { TimeZoneOptions } from '../../time-zone-options';

/** The zones that a time can be in, with those of the account and of the `dates` that are already there. */
export function DateZones({ timeZone, dates }: { timeZone: string; dates?: OpportunityDates }) {
  const t = useTranslations('OpportunityForm');
  const { applicationWindow, event } = dates ?? {};
  const written = [applicationWindow?.opens, applicationWindow?.closes, event?.starts, event?.ends];
  const chosen = [timeZone, ...written.flatMap((date) => (date && hasTime(date) ? [date.timeZone] : []))];
  return (
    <>
      <option value={anywhereOnEarth}>{t('anywhereOnEarth')}</option>
      <TimeZoneOptions chosen={chosen.filter((zone) => zone !== anywhereOnEarth)} />
    </>
  );
}

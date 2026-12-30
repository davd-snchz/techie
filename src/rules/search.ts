import { aMark } from './marks';
import { datesOf } from './next-date';
import type { OpportunityDates } from './opportunity';

/** Whether every word that someone looks for is somewhere in what is written, whatever its capitals and accents. */
export function saysAll(written: readonly (string | null)[], lookedFor: string): boolean {
  const text = plain(written.join('\n'));
  return plain(lookedFor)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Without accents or capitals, which nobody has to write to find something. */
export const plain = (written: string) => written.normalize('NFKD').replace(aMark, '').toLowerCase();

/** Whether any date of an Opportunity falls between two days of the person, or its Event is under way then. */
export function hasDateBetween(
  opportunity: OpportunityDates,
  { from = '0000', to = '9999' }: { from?: string | undefined; to?: string | undefined },
  now: Date,
  timeZone: string,
): boolean {
  const dates = datesOf({ ...opportunity, status: 'pending' }, now, timeZone);
  if (dates.some(({ day }) => from <= day && day <= to)) return true;
  const day = (name: string) => dates.find((date) => date.name === name)?.day;
  const [starts, ends] = [day('starts'), day('ends')];
  return !!starts && !!ends && starts <= to && from <= ends;
}

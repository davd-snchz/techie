import { dayLater } from './calendar';
import { calendarDay } from './day';
import type { OpportunityDates, OpportunityFacts, Status } from './opportunity';

type Example = OpportunityDates & Pick<OpportunityFacts, 'category' | 'mode'> & { id: string; status: Status };
type Days = { opens?: number; closes?: number; starts?: number; ends?: number };

/** In days from today. Their names and places are words of each language. */
const invented = [
  { id: 'hackathon', category: 'hackathon', mode: 'in-person', days: { opens: -12, closes: 4, starts: 19, ends: 20 } },
  { id: 'talk', category: 'talk', mode: 'in-person', days: { starts: 9 } },
  { id: 'grant', category: 'scholarship', mode: 'in-person', days: { opens: -8, closes: 13 } },
  { id: 'internship', category: 'internship', mode: 'in-person', days: { opens: 18, closes: 45 } },
  { id: 'job', category: 'job', mode: 'both', days: { opens: -3, closes: 24 } },
  { id: 'conference', category: 'talk', mode: 'in-person', status: 'applied', days: { opens: -30, closes: -2, starts: 30, ends: 32 } },
  { id: 'course', category: 'course', mode: 'online', days: { opens: -10, closes: 34 } },
  { id: 'master', category: 'course', mode: 'in-person', days: { opens: -1, closes: 66 } },
] as const satisfies (Omit<Example, keyof OpportunityDates | 'status'> & { status?: Status; days: Days })[];

export type ExampleOpportunity = Example & { id: (typeof invented)[number]['id'] };

/** The invented Opportunities of the landing, dated from the day it is for whoever looks. Only one is Urgent. */
export function exampleOpportunities(now: Date, timeZone: string): ExampleOpportunity[] {
  const today = calendarDay(now, timeZone);
  const on = (days: number | undefined) => (days === undefined ? null : { date: dayLater(today, days) });
  return invented.map(({ days, ...facts }) => {
    const { opens, closes, starts, ends }: Days = days;
    const [closing, start] = [on(closes), on(starts)];
    return {
      status: 'pending',
      ...facts,
      applicationWindow: closing && { opens: on(opens), closes: closing },
      event: start && { starts: start, ends: on(ends) },
    };
  });
}

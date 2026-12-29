import { hasTime } from '@/rules/exact-date';
import type { DraftDate, ExactDate, OpportunityContent, OpportunityDraft } from '@/rules/opportunity';

/** What a field is given when it has something in it that is not a whole date, or a whole time. */
export const unfinished = 'unfinished';

export const dateNames = ['opens', 'closes', 'starts', 'ends'] as const;
export type DateName = (typeof dateNames)[number];

/** What each field says, or nothing if it is not there. */
export type Fields = (name: string) => string | undefined;

export function fieldsIn(form: FormData): Fields {
  return (name) => {
    const value = form.get(name);
    return typeof value === 'string' ? value : undefined;
  };
}

/** What the form says, as the rules read it. A part exists as soon as it has one of its dates. */
export function draftIn(form: FormData): OpportunityDraft {
  const fields = fieldsIn(form);
  const [opens, closes, starts, ends] = dateNames.map((name) => dateIn(fields, name)) as [Date, Date, Date, Date];
  return {
    title: fields('title') ?? '',
    applicationWindow: opens || closes ? { opens, closes } : null,
    event: starts || ends ? { starts, ends } : null,
  };
}

type Date = DraftDate | null;

/** What the form says in a date. Its time is there, even if empty, only when it has been asked for. */
export function dateIn(fields: Fields, name: DateName): Date {
  const date = fields(name) ?? '';
  const time = fields(`${name}Time`);
  if (time === undefined) return date ? { date } : null;
  return date || time ? { date, time, timeZone: fields(`${name}TimeZone`) ?? '' } : null;
}

/** The other way round: what each field of the form says to describe an Opportunity. */
export function fieldsOf({ title, applicationWindow, event }: OpportunityContent): Fields {
  const values: Record<string, string | undefined> = {
    title,
    ...fieldsOfDate('opens', applicationWindow?.opens),
    ...fieldsOfDate('closes', applicationWindow?.closes),
    ...fieldsOfDate('starts', event?.starts),
    ...fieldsOfDate('ends', event?.ends),
  };
  return (name) => values[name];
}

function fieldsOfDate(name: DateName, date: ExactDate | null | undefined) {
  if (!date) return {};
  return { [name]: date.date, ...(hasTime(date) && { [`${name}Time`]: date.time, [`${name}TimeZone`]: date.timeZone }) };
}

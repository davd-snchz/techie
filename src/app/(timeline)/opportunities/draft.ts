import type { DraftDate, OpportunityDraft } from '@/rules/opportunity';

/** What a field is given when it has something in it that is not a whole date, or a whole time. */
export const unfinished = 'unfinished';

export const dateFields = ['opens', 'closes', 'starts', 'ends'] as const;
export type DateField = (typeof dateFields)[number];

/** What the form says, as the rules read it. A part exists as soon as it has one of its dates. */
export function draftIn(form: FormData): OpportunityDraft {
  const [opens, closes, starts, ends] = dateFields.map((field) => dateIn(form, field)) as [Date, Date, Date, Date];
  return {
    title: text(form, 'title'),
    applicationWindow: opens || closes ? { opens, closes } : null,
    event: starts || ends ? { starts, ends } : null,
  };
}

type Date = DraftDate | null;

/** What the form says in a date. Its time is there, even if empty, only when it has been asked for. */
export function dateIn(form: FormData, field: DateField): Date {
  const date = text(form, field);
  if (!form.has(`${field}Time`)) return date ? { date } : null;
  const time = text(form, `${field}Time`);
  return date || time ? { date, time, timeZone: text(form, `${field}TimeZone`) } : null;
}

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

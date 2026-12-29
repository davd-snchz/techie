import type { ExactDate, OpportunityContent, OpportunityDraft } from '@/rules/opportunity';

/** What a date field is given when it has something in it that is not a whole date. */
export const unfinished = 'unfinished';

/** What the form says, as the rules read it. A part exists as soon as it has one of its dates. */
export function draftIn(form: FormData): OpportunityDraft {
  const [opens, closes, starts, ends] = ['opens', 'closes', 'starts', 'ends'].map((field) => date(form, field)) as [Date, Date, Date, Date];
  return {
    title: text(form, 'title'),
    applicationWindow: opens || closes ? { opens, closes } : null,
    event: starts || ends ? { starts, ends } : null,
    link: text(form, 'link'),
    category: text(form, 'category'),
    mode: text(form, 'mode'),
    place: text(form, 'place'),
    description: text(form, 'description'),
  };
}

/** The other way round: what each field of the form says to describe an Opportunity. */
export function fieldsOf({ title, applicationWindow, event, link, category, mode, place, description }: OpportunityContent) {
  return {
    title,
    opens: applicationWindow?.opens?.date,
    closes: applicationWindow?.closes.date,
    starts: event?.starts.date,
    ends: event?.ends?.date,
    link: link ?? undefined,
    category: category ?? undefined,
    mode: mode ?? undefined,
    place: place ?? undefined,
    description: description ?? undefined,
  };
}

type Date = ExactDate | null;

function date(form: FormData, field: string): Date {
  const written = text(form, field);
  return written ? { date: written } : null;
}

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

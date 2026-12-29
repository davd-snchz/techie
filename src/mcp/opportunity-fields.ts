import * as z from 'zod';
import type { Changes } from '@/operations/opportunities';
import { categories, descriptionLength, linkLength, modes, placeLength, sent, statuses, titleLength, type DraftDate, type OpportunityDraft, type Status } from '@/rules/opportunity';
import { described } from './reading';

/*
 * How an AI writes an Opportunity. What the rules check is only described here, so that they say all that is wrong
 * at once: `meta` tells the AI about it and refuses nothing.
 */

const day = z.string().describe('A day, as 2027-03-15');
const time = z.string().describe('As 14:00. Only if the source gives one: without it, the day ends at 23:59');
const timeZone = z.string().describe('The zone of "time", as Europe/Madrid, or Etc/GMT+12 for Anywhere on Earth. Without it, the person\'s');
const date = described(['date'], { date: day.optional(), time: time.optional(), time_zone: timeZone.optional() });

const title = z.string().meta({ maxLength: titleLength }).describe('As the source writes it');
const description = z.string().meta({ maxLength: descriptionLength }).describe("Plain text, in the person's language");
const link = z.string().meta({ maxLength: linkLength }).describe('A whole http or https address');
const mode = z.string().meta({ enum: [...modes] });
const place = z.string().meta({ maxLength: placeLength });
const category = z.string().meta({ enum: [...categories] }).describe('"talk" is also for a conference');
const allowDuplicate = z.boolean().describe('Only after the error possible_duplicate, if the person wants both');
const allowPassed = z.boolean().describe('Only after the error date_passed, if the person says that the date is right');

export const writtenOpportunity = described(['title'], {
  title: title.optional(),
  application_window: described(['closes'], { opens: date.optional(), closes: date.optional() })
    .optional()
    .describe('When it is possible to apply'),
  event: described(['starts'], { starts: date.optional(), ends: date.optional() })
    .optional()
    .describe('When it takes place. Without "ends", it lasts one day'),
  description: description.optional(),
  link: link.optional(),
  mode: mode.optional(),
  place: place.optional(),
  category: category.optional(),
  status: z.enum(statuses).optional().describe('Without it, pending. Only when the person says that they have applied or do not want it'),
  allow_duplicate: allowDuplicate.optional(),
  allow_passed: allowPassed.optional(),
});

// Here `null` removes, so it is only taken by what can be removed. Inside a date, which is replaced whole, and in what
// is allowed, it is the same as nothing.
const newDate = described(['date'], { date: day.optional(), time: time.nullish(), time_zone: timeZone.nullish() });

export const writtenChanges = described(['id'], {
  id: z.string().optional().describe('The "id" that find_opportunities gives. It is also the last part of its address'),
  title: title.optional(),
  application_window: z
    .strictObject({ opens: newDate.nullish(), closes: newDate.optional() })
    .nullish()
    .describe('When it is possible to apply. Only the dates sent change. "closes" is needed if it had no window'),
  event: z
    .strictObject({ starts: newDate.optional(), ends: newDate.nullish() })
    .nullish()
    .describe('When it takes place. Only the dates sent change. "starts" is needed if it had no event'),
  description: description.nullish(),
  link: link.nullish(),
  mode: mode.nullish(),
  place: place.nullish(),
  category: category.nullish(),
  status: z.enum(statuses).optional().describe('Only when the person asks to change it'),
  allow_duplicate: allowDuplicate.nullish(),
  allow_passed: allowPassed.nullish(),
});

/** The same, as the rules read it. */
export function draftOf(written: z.output<typeof writtenOpportunity>): OpportunityDraft & { status?: Status | undefined } {
  const { application_window: applicationWindow, event, title = '', ...rest } = written;
  return {
    ...rest,
    title,
    applicationWindow: applicationWindow ? { opens: dateOf(applicationWindow.opens), closes: dateOf(applicationWindow.closes) } : null,
    event: event ? { starts: dateOf(event.starts), ends: dateOf(event.ends) } : null,
  };
}

/** What changes, as the operations read it. What was not sent is undefined. */
export function changesOf({ application_window: window, event, ...rest }: z.output<typeof writtenChanges>): Changes {
  const { title, description, link, mode, place, category, status } = rest;
  return {
    ...sent({ title, description, link, mode, place, category }),
    ...(window !== undefined && { applicationWindow: window && sent({ opens: newDateOf(window.opens), closes: newDateOf(window.closes) }) }),
    ...(event !== undefined && { event: event && sent({ starts: newDateOf(event.starts), ends: newDateOf(event.ends) }) }),
    status,
  };
}

const dateOf = (given: z.output<typeof newDate> | null | undefined): DraftDate | null =>
  given ? { date: given.date ?? '', ...sent({ time: given.time ?? undefined, timeZone: given.time_zone ?? undefined }) } : null;

const newDateOf = (given: z.output<typeof newDate> | null | undefined) => (given === undefined ? undefined : dateOf(given));

import * as z from 'zod';
import { categories, descriptionLength, linkLength, modes, placeLength, statuses, titleLength, type DraftDate, type OpportunityDraft, type Status } from '@/rules/opportunity';
import { described } from './reading';

/*
 * How an AI writes an Opportunity. What the rules check is only described here, so that they say all that is wrong
 * at once: `meta` tells the AI about it and refuses nothing.
 */

const date = described(['date'], {
  date: z.string().optional().describe('A day, as 2027-03-15'),
  time: z.string().optional().describe('As 14:00. Only if the source gives one: without it, the day ends at 23:59'),
  time_zone: z.string().optional().describe('The zone of "time", as Europe/Madrid, or Etc/GMT+12 for Anywhere on Earth. Without it, the person\'s'),
});

export const writtenOpportunity = described(['title'], {
  title: z.string().meta({ maxLength: titleLength }).optional().describe('As the source writes it'),
  application_window: described(['closes'], { opens: date.optional(), closes: date.optional() })
    .optional()
    .describe('When it is possible to apply'),
  event: described(['starts'], { starts: date.optional(), ends: date.optional() })
    .optional()
    .describe('When it takes place. Without "ends", it lasts one day'),
  description: z.string().meta({ maxLength: descriptionLength }).optional().describe("Plain text, in the person's language"),
  link: z.string().meta({ maxLength: linkLength }).optional().describe('A whole http or https address'),
  mode: z.string().meta({ enum: [...modes] }).optional(),
  place: z.string().meta({ maxLength: placeLength }).optional(),
  category: z.string().meta({ enum: [...categories] }).optional().describe('"talk" is also for a conference'),
  status: z.enum(statuses).optional().describe('Without it, pending. Only when the person says that they have applied or do not want it'),
  allow_duplicate: z.boolean().optional().describe('Only after the error possible_duplicate, if the person wants both'),
  allow_passed: z.boolean().optional().describe('Only after the error date_passed, if the person says that the date is right'),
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

const dateOf = (given: z.output<typeof date> | undefined): DraftDate | null =>
  given ? { date: given.date ?? '', time: given.time, timeZone: given.time_zone } : null;

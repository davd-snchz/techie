import type { opportunity, post } from '@/database/schema';
import { hasTime } from '@/rules/exact-date';
import type { ExactDate, OpportunityContent } from '@/rules/opportunity';

type Row = typeof opportunity.$inferSelect;
/** Those that both tables have, apart from what identifies a row. */
type Columns = Pick<Row, Exclude<keyof Row & keyof typeof post.$inferSelect, 'id' | 'userId'>>;

/** What describes an Opportunity or a Post, in the columns that both tables have. */
export function contentColumns({ title, applicationWindow, event, link, category, mode, place, description }: OpportunityContent): Columns {
  const opens = dateColumns(applicationWindow?.opens);
  const closes = dateColumns(applicationWindow?.closes);
  const starts = dateColumns(event?.starts);
  const ends = dateColumns(event?.ends);
  return {
    title,
    opensOn: opens.on,
    opensTime: opens.time,
    opensTimeZone: opens.timeZone,
    closesOn: closes.on,
    closesTime: closes.time,
    closesTimeZone: closes.timeZone,
    startsOn: starts.on,
    startsTime: starts.time,
    startsTimeZone: starts.timeZone,
    endsOn: ends.on,
    endsTime: ends.time,
    endsTimeZone: ends.timeZone,
    link,
    category,
    mode,
    place,
    description,
  };
}

function dateColumns(date: ExactDate | null | undefined) {
  if (!date) return { on: null, time: null, timeZone: null };
  return hasTime(date) ? { on: date.date, time: date.time, timeZone: date.timeZone } : { on: date.date, time: null, timeZone: null };
}

/** The other way round. Nothing else in the row comes with it. */
export function contentOf(row: Columns): OpportunityContent {
  const { title, link, category, mode, place, description } = row;
  const closes = fromColumns(row.closesOn, row.closesTime, row.closesTimeZone);
  const starts = fromColumns(row.startsOn, row.startsTime, row.startsTimeZone);
  return {
    title,
    applicationWindow: closes && { opens: fromColumns(row.opensOn, row.opensTime, row.opensTimeZone), closes },
    event: starts && { starts, ends: fromColumns(row.endsOn, row.endsTime, row.endsTimeZone) },
    link,
    category,
    mode,
    place,
    description,
  };
}

function fromColumns(date: string | null, time: string | null, timeZone: string | null): ExactDate | null {
  if (!date) return null;
  // Postgres also gives the seconds, which nobody has written.
  return time && timeZone ? { date, time: time.slice(0, 5), timeZone } : { date };
}

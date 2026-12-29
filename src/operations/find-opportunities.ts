import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '@/database/client';
import { opportunity } from '@/database/schema';
import { standing, type Standing } from '@/rules/next-date';
import type { Category, Status } from '@/rules/opportunity';
import { hasDateBetween, saysAll } from '@/rules/search';
import { fromRow, type Opportunity } from './opportunities';
import type { Person } from './sign-in';

export type Search = {
  /** Words that are all in the title, the place or the description. */
  text?: string | undefined;
  /** Without it, pending and applied. */
  statuses?: readonly Status[] | undefined;
  categories?: readonly Category[] | undefined;
  /** Days of the person, both included. */
  from?: string | undefined;
  to?: string | undefined;
  /** Whether to bring what has passed too. */
  passed?: boolean | undefined;
  /** From 1. */
  page?: number | undefined;
};

export type Found = { total: number; page: number; pages: number; opportunities: (Opportunity & { standing: Standing })[] };

const pageSize = 20;

/**
 * Searches the Opportunities of a person. First what is ahead, by Next Date, then what has passed, the last one
 * first, and then what is discarded.
 */
export async function findOpportunities(database: Database, person: Person, search: Search, now: Date): Promise<Found> {
  const { text = '', statuses = ['pending', 'applied'], categories, from, to, passed = false, page = 1 } = search;
  const rows = await database
    .select()
    .from(opportunity)
    .where(
      and(
        eq(opportunity.userId, person.id),
        inArray(opportunity.status, [...statuses]),
        categories && inArray(opportunity.category, [...categories]),
      ),
    )
    .orderBy(opportunity.createdAt, opportunity.id);

  // When something passes depends on the moment and on the zone, so it is not for the database to say.
  const all = rows
    .map(fromRow)
    .filter(({ title, place, description }) => saysAll([title, place, description], text))
    .filter((one) => hasDateBetween(one, { from, to }, now, person.timeZone))
    .map((one) => ({ ...one, standing: standing(one, now, person.timeZone) }))
    .filter((one) => passed || one.standing.is !== 'passed')
    .sort((one, other) => place(one.standing) - place(other.standing) || order(one.standing) - order(other.standing));

  const pages = Math.max(1, Math.ceil(all.length / pageSize));
  return { total: all.length, page, pages, opportunities: all.slice((page - 1) * pageSize, page * pageSize) };
}

const place = ({ is }: Standing) => ['ahead', 'passed', 'discarded'].indexOf(is);

function order(standing: Standing): number {
  switch (standing.is) {
    case 'ahead':
      return standing.next.moment.getTime();
    case 'passed':
      return -standing.last.moment.getTime();
    case 'discarded':
      return 0;
  }
}

import { amounts, asKept } from './kept-options';
import type { Status } from './opportunity';

export const filters = ['all', 'pending', 'applied'] as const;

/** What a person chooses to see in the Timeline, and is remembered in their browser. The scale is not. */
export type TimelineOptions = { filter: (typeof filters)[number]; amount: (typeof amounts)[number] };

export const firstOptions: TimelineOptions = { filter: 'all', amount: 'all' };

/** Those to see, given in the order of who speaks first: the next 8 are the first 8 that the filter leaves. */
export function chosenOnes<One extends { opportunity: { status: Status } }>(all: readonly One[], { filter, amount }: TimelineOptions): One[] {
  const left = all.filter(({ opportunity }) => filter === 'all' || opportunity.status === filter);
  return amount === 'all' ? left : left.slice(0, Number(amount));
}

/** The options as the browser keeps them: `applied.8`. */
export const { written, optionsFrom } = asKept<TimelineOptions>({ filter: filters, amount: amounts }, firstOptions);

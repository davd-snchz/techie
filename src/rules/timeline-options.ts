import type { Status } from './opportunity';

export const filters = ['all', 'pending', 'applied'] as const;
export const amounts = ['all', '30', '8'] as const;

/** What a person chooses to see in the Timeline, and is remembered in their browser. The scale is not. */
export type TimelineOptions = { filter: (typeof filters)[number]; amount: (typeof amounts)[number] };

export const firstOptions: TimelineOptions = { filter: 'all', amount: 'all' };

/** Those to see, given in the order of who speaks first: the next 8 are the first 8 that the filter leaves. */
export function chosenOnes<One extends { opportunity: { status: Status } }>(all: readonly One[], { filter, amount }: TimelineOptions): One[] {
  const left = all.filter(({ opportunity }) => filter === 'all' || opportunity.status === filter);
  return amount === 'all' ? left : left.slice(0, Number(amount));
}

/** The options as the browser keeps them: `applied.8`. */
export const written = ({ filter, amount }: TimelineOptions): string => `${filter}.${amount}`;

/** What `written` wrote. Anyone can change what a browser keeps, so what is not understood counts as nothing. */
export function optionsFrom(kept: string | undefined): TimelineOptions {
  const [filterKept, amountKept, ...more] = (kept ?? '').split('.');
  const filter = filters.find((one) => one === filterKept);
  const amount = amounts.find((one) => one === amountKept);
  return filter && amount && more.length === 0 ? { filter, amount } : firstOptions;
}

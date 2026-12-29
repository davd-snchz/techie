import type { Branch, Limb } from './branches';
import { dayLater } from './calendar';

/** How many pixels of the line a day takes. */
export const perDay = { weeks: 30 };

/** Where today is on the line. */
export const nowAt = 160;

const shortest = 50;
const longest = 120;

/** They lean to the right as they leave the line, this many pixels for each one of height. */
export const slant = 0.2;

/** How far the one that speaks reaches from the line, and how long the blade at its tip is. */
export const speaking = { length: 140, blade: 110 };

/** An Opportunity in the Timeline of a wide screen, standing on the line. */
export type Spike<Dated> = {
  opportunity: Dated;
  /** The one of its Next Date. */
  branch: Branch;
  /** Applications go up and Events go down. */
  side: 'up' | 'down';
  /** Where its base is on the line, in pixels. */
  x: number;
  /** How far it reaches from the line while another one speaks, in pixels. */
  length: number;
};

/** As far as the line is true to time: five years. What is later stands after it, however late it is. */
const lastDay = 5 * 52 * 7;

/** Clear of the last date that is written. */
const afterTheDates = lastDay + 10;

/** Between those of one day, while they fit in it. */
const together = 10;

/** Stands each Opportunity on its Next Date, in the order they come. Those of one day share its room. */
export function plant<Dated>(limbs: readonly Limb<Dated>[], scale: number): Spike<Dated>[] {
  const standing = limbs.map(({ opportunity, branches }) => {
    const branch = branches[0]!;
    const { name, daysLeft } = branch.date;
    const side: Spike<Dated>['side'] = name === 'starts' || name === 'ends' ? 'down' : 'up';
    const day = Math.min(daysLeft, afterTheDates);
    return { opportunity, branch, side, day, place: `${side} ${day}` };
  });
  const sharing = Map.groupBy(standing, ({ place }) => place);

  return standing.map((one) => {
    const { opportunity, branch, side, day, place } = one;
    const all = sharing.get(place)!;
    const apart = day > lastDay ? together : Math.min(together, scale / all.length);
    return {
      opportunity,
      branch,
      side,
      x: nowAt + day * scale + all.indexOf(one) * apart,
      length: Math.round(shortest + (longest - shortest) * closeness(branch.date.daysLeft)),
    };
  });
}

/** From 1, today, to 0, more than half a year away. */
export const closeness = (daysLeft: number): number => 1 - Math.min(1, Math.log(1 + daysLeft) / Math.log(200));

/** The dates written along the line, one a week: as far as the last spike, and across any screen. */
export function datesWritten(spikes: readonly Spike<unknown>[], today: string, scale: number): { day: string; x: number }[] {
  const acrossAScreen = 4000 / scale;
  const last = Math.max(acrossAScreen, ...spikes.map(({ branch }) => Math.min(branch.date.daysLeft, lastDay)));
  return Array.from({ length: Math.ceil(last / 7) }, (_, before) => {
    const days = (before + 1) * 7;
    return { day: dayLater(today, days), x: nowAt + days * scale };
  });
}

type Pointer = { side: Spike<unknown>['side']; x: number; /** From the line. */ away: number };

/** How far from a spike it can still be pointed at. */
const near = 18;

/** The spike that is pointed at, if any: the nearest one, or the one that speaks by the drawing at its tip. */
export function spikeAt<Dated>({ side, x, away }: Pointer, spikes: readonly Spike<Dated>[], spoken?: Spike<Dated>): Spike<Dated> | undefined {
  if (spoken?.side === side && Math.abs(away - speaking.length) < 24) {
    const { left, right } = tipReach(spoken);
    const fromTip = x - (spoken.x + speaking.length * slant);
    if (fromTip > left - 4 && fromTip < right + 4) return spoken;
  }
  let nearest: { spike: Spike<Dated>; distance: number } | undefined;
  for (const spike of spikes) {
    const distance = Math.abs(x - spike.x - away * slant);
    const length = spike === spoken ? speaking.length : spike.length;
    if (spike.side === side && away <= length + 14 && distance < (nearest?.distance ?? near)) nearest = { spike, distance };
  }
  return nearest?.spike;
}

/** How far the drawing at the tip of the one that speaks goes to each side of it. */
function tipReach({ branch: { date, lasts } }: Spike<unknown>): { left: number; right: number } {
  if (date.name === 'closes') return { left: -speaking.blade, right: 0 };
  if (date.name === 'opens') return { left: 0, right: speaking.blade };
  return { left: -22, right: lasts ? 52 : 22 };
}

/** How many spikes there are past a point of the line, and where the nearest of them is. */
export function furtherOn(spikes: readonly Spike<unknown>[], edge: number): { howMany: number; nearest: number | null } {
  const past = spikes.map(({ x }) => x).filter((x) => x > edge);
  return { howMany: past.length, nearest: past.length > 0 ? Math.min(...past) : null };
}

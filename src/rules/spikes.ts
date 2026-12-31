import type { Branch, Limb } from './branches';
import { dayLater } from './calendar';

export const scales = ['days', 'weeks', 'months'] as const;
export type Scale = (typeof scales)[number];

/** How the line is measured, in pixels. */
export type Ruler = {
  /** What a day takes. */
  perDay: number;
  /** Between those of one day, while they fit in it. */
  together: number;
  /** What is left free at the end of a day, before the next one. */
  free: number;
  /** How many days there are from one date that is written to the next. */
  datesEvery: number;
};

/** The least there is in days between two of one day, so that each can be pointed at. */
const pointable = 12;
/** Up to here the days grow to hold those of one day. */
const mostInADay = 40;

/** Days are as wide as the fullest one needs: all of them, so that the line is still true to time. */
export function rulerOf(scale: Scale, limbs: readonly Limb<unknown>[]): Ruler {
  if (scale === 'weeks') return { perDay: 30, together: 10, free: 0, datesEvery: 7 };
  if (scale === 'months') return { perDay: 10, together: 10, free: 0, datesEvery: 14 };
  const free = 24;
  const fullest = Math.max(0, ...Map.groupBy(limbs, (limb) => placeOf(limb).key).values().map((all) => all.length));
  return { perDay: Math.max(130, free + pointable * Math.min(fullest, mostInADay)), together: 26, free, datesEvery: 1 };
}

/** Where today is on the line. */
export const nowAt = 160;

/** At rest they are half retracted: this much of the length that goes with their date, from the furthest one to today. */
const atRest = 0.55;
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

/** The day and the side where an Opportunity stands. */
function placeOf({ branches }: Limb<unknown>) {
  const { name, daysLeft } = branches[0]!.date;
  const side: Spike<unknown>['side'] = name === 'starts' || name === 'ends' ? 'down' : 'up';
  const day = Math.min(daysLeft, afterTheDates);
  return { side, day, key: `${side} ${day}` };
}

/** Stands each Opportunity on its Next Date, in the order they come. Those of one day share its room. */
export function plant<Dated>(limbs: readonly Limb<Dated>[], { perDay, together, free }: Ruler): Spike<Dated>[] {
  const sharing = Map.groupBy(limbs, (limb) => placeOf(limb).key);

  return limbs.map((limb) => {
    const { side, day, key } = placeOf(limb);
    const branch = limb.branches[0]!;
    const all = sharing.get(key)!;
    const apart = day > lastDay ? together : Math.min(together, (perDay - free) / all.length);
    return {
      opportunity: limb.opportunity,
      branch,
      side,
      x: nowAt + day * perDay + all.indexOf(limb) * apart,
      length: Math.round(atRest * (shortest + (longest - shortest) * closeness(branch.date.daysLeft))),
    };
  });
}

/** From 1, today, to 0, more than half a year away. */
export const closeness = (daysLeft: number): number => 1 - Math.min(1, Math.log(1 + daysLeft) / Math.log(200));

/** The dates written along the line: as far as the last spike, and across any screen. */
export function datesWritten(spikes: readonly Spike<unknown>[], today: string, { perDay, datesEvery }: Ruler): { day: string; x: number }[] {
  const acrossAScreen = 4000 / perDay;
  const last = Math.max(acrossAScreen, ...spikes.map(({ branch }) => Math.min(branch.date.daysLeft, lastDay)));
  return Array.from({ length: Math.ceil(last / datesEvery) }, (_, before) => {
    const days = (before + 1) * datesEvery;
    return { day: dayLater(today, days), x: nowAt + days * perDay };
  });
}

type Pointer = { side: Spike<unknown>['side']; x: number; /** From the line. */ away: number };

/** How far from a spike it can still be pointed at. */
const near = 18;
/** How far beyond its tip: further for one at rest, which is short. */
const beyond = { speaking: 14, atRest: 38 };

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
    const reach = spike === spoken ? speaking.length + beyond.speaking : spike.length + beyond.atRest;
    if (spike.side === side && away <= reach && distance < (nearest?.distance ?? near)) nearest = { spike, distance };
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

/** What is seen at a point of the screen, so that it is still there in another scale: a spike, or else a day. */
export type Sight = { opportunity: unknown; day: number; at: number };

type Window = { /** How far the line has moved. */ left: number; width: number };

/** What not to lose of what is seen: the one selected, today if the line has not moved, or the day in the middle. */
export function inSight<Dated>({ left, width }: Window, spikes: readonly Spike<Dated>[], { perDay }: Ruler, selected?: Spike<Dated>): Sight {
  if (selected && spikes.includes(selected) && selected.x >= left && selected.x <= left + width) {
    return { opportunity: selected.opportunity, day: (selected.x - nowAt) / perDay, at: selected.x - left };
  }
  if (left <= 0) return { opportunity: null, day: 0, at: nowAt };
  return { opportunity: null, day: (left + width / 2 - nowAt) / perDay, at: width / 2 };
}

/** How far the line has to move for it to be seen at the same place. */
export function leftOf({ opportunity, day, at }: Sight, spikes: readonly Spike<unknown>[], { perDay }: Ruler): number {
  const x = spikes.find((spike) => spike.opportunity === opportunity)?.x ?? nowAt + day * perDay;
  return Math.max(0, x - at);
}

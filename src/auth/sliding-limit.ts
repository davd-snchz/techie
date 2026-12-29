/** Counts one time more for someone. If they have none left, it does not count, and says how many seconds to wait. */
export type SlidingLimit = (who: string, now: Date) => number | null;

/**
 * At most so many times within so many milliseconds, whenever they begin. Better Auth has its own limits, but they
 * only start again after a silence, and an address that many people share is never silent.
 *
 * It is kept in memory: there is one Techie, and starting again only forgives what was counted.
 */
export function slidingLimit({ atMost, within }: { atMost: number; within: number }): SlidingLimit {
  // In the order of their last time, so that who has nothing left to count is always at the front.
  const taken = new Map<string, number[]>();

  return (who, now) => {
    const since = now.getTime() - within;
    for (const [one, times] of taken) {
      if (times.at(-1)! > since) break;
      taken.delete(one);
    }
    const times = (taken.get(who) ?? []).filter((time) => time > since);
    if (times.length >= atMost) return Math.ceil((times[0]! - since) / 1000);
    taken.delete(who);
    taken.set(who, [...times, now.getTime()]);
    return null;
  };
}

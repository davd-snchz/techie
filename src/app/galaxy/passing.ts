import type { Fallen } from './falls';

/** What Techie says of what has passed: until which moment, and how many milliseconds later another one will. */
export type SinceVisit = { at: Date; fallen: Fallen[]; next: number | null };

type Answers = {
  /** Asks what has passed since the last visit, on any device. Without a session there is no answer. */
  ask: () => Promise<SinceVisit | null>;
  /** Takes them out of the sky, and calls `done` once they have fallen. `isBack` is whether the person has just come. */
  swallow: (fallen: Fallen[], isBack: boolean, done: () => void) => void;
  /** The person has seen the Galaxy as it was at that moment. */
  seen: (at: Date) => Promise<void>;
};

/** The longest that a browser can wait. */
const longest = 2 ** 31 - 1;
/** So that two clocks that disagree a little do not ask all the time. */
const shortest = 1000;
const afterAFailure = 60_000;

/**
 * Follows what passes. It asks when the person comes, when they come back to the tab, and at the moment when the next
 * one passes. If the Galaxy is not in sight then, it waits until it is. In between there is only one timer.
 */
export function followPassing({ ask, swallow, seen }: Answers) {
  let isClosed = false;
  let inSight = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** There is something to ask, and whether it is because the person has come. */
  let owed: { isBack: boolean } | null = { isBack: true };
  let busy = false;

  const canBeSeen = () => inSight && document.visibilityState === 'visible';

  function expect(next: number | null) {
    clearTimeout(timer);
    if (next === null || isClosed) return;
    timer = setTimeout(() => owe(false), Math.min(longest, Math.max(shortest, next)));
  }

  function owe(isBack: boolean) {
    owed = { isBack: isBack || !!owed?.isBack };
    void look();
  }

  async function look() {
    if (isClosed || busy || !owed || !canBeSeen()) return;
    busy = true;
    const { isBack } = owed;
    owed = null;
    try {
      const since = await ask();
      if (isClosed || !since) return;
      if (canBeSeen()) {
        expect(since.next);
        await new Promise<void>((done) => swallow(since.fallen, isBack, done));
        // It only counts as a visit now. Whoever left before has not seen them fall.
        await seen(since.at);
      } else owed = { isBack };
    } catch {
      owed = { isBack };
      expect(afterAFailure);
      return;
    } finally {
      busy = false;
    }
    void look();
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') owe(true);
  }
  document.addEventListener('visibilitychange', onVisibility);

  return {
    /** The next one passes in so many milliseconds. */
    expect,
    /** Whether nothing is over the Galaxy. */
    setInSight(is: boolean) {
      inSight = is;
      void look();
    },
    close() {
      isClosed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

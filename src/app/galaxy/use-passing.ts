import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { viewUnder } from '../view';
import { noteVisit, whatFalls } from './actions';
import { followPassing } from './passing';
import type { Sky } from './sky';

/** What was in the Black Hole at the moment when the server drew the page, and in how many milliseconds something else will be. */
export type HasPassed = { at: Date; ids: string[]; next: number | null };

/** Has the Black Hole swallow what passes, and gives how many it has swallowed since the last visit that are still in it. */
export function usePassing(sky: RefObject<Pick<Sky, 'swallow'> | null>, passed: HasPassed): number {
  const router = useRouter();
  const address = usePathname();
  const isInSight = address === viewUnder(address);
  const passing = useRef<ReturnType<typeof followPassing>>(null);
  /** What the page says now. */
  const drawn = useRef(passed);
  const [swallowed, setSwallowed] = useState<string[]>([]);

  useEffect(() => {
    const opened = followPassing({
      ask: whatFalls,
      seen: noteVisit,
      swallow({ at, fallen }, isBack, done) {
        const ids = fallen.map(({ id }) => id);
        sky.current?.swallow(fallen, done);
        setSwallowed((before) => (isBack ? ids : [...before, ...ids]));
        // The page still says that something is ahead. It may not fall here, because another device has seen it fall.
        // Once drawn again, what comes next is later than this answer, so it is asked only once.
        const { at: drawnAt, next } = drawn.current;
        if (ids.length > 0 || (next !== null && at.getTime() >= drawnAt.getTime() + next)) router.refresh();
      },
    });
    passing.current = opened;
    return () => opened.close();
  }, [sky, router]);

  // A layer covers it all on a phone, so what passes waits until it is closed.
  useEffect(() => passing.current?.setInSight(isInSight), [isInSight]);
  useEffect(() => {
    drawn.current = passed;
    passing.current?.expect(passed.next);
  }, [passed]);

  return swallowed.filter((id) => passed.ids.includes(id)).length;
}

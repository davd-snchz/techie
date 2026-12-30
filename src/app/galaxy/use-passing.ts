import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { viewUnder } from '../view';
import { noteVisit, whatFalls } from './actions';
import { followPassing } from './passing';
import type { Sky } from './sky';

/** What was in the Black Hole when the server drew the page, and in how many milliseconds something else will be. */
export type HasPassed = { ids: string[]; next: number | null };

/** Has the Black Hole swallow what passes, and gives how many it has swallowed since the last visit that are still in it. */
export function usePassing(sky: RefObject<Pick<Sky, 'swallow'> | null>, passed: HasPassed): number {
  const router = useRouter();
  const address = usePathname();
  const isInSight = address === viewUnder(address);
  const passing = useRef<ReturnType<typeof followPassing>>(null);
  const [swallowed, setSwallowed] = useState<string[]>([]);

  useEffect(() => {
    const opened = followPassing({
      ask: whatFalls,
      seen: noteVisit,
      swallow(fallen, isBack, done) {
        const ids = fallen.map(({ id }) => id);
        sky.current?.swallow(fallen, done);
        setSwallowed((before) => (isBack ? ids : [...before, ...ids]));
        // The page still says that they are ahead.
        if (ids.length > 0) router.refresh();
      },
    });
    passing.current = opened;
    return () => opened.close();
  }, [sky, router]);

  // A layer covers it all on a phone, so what passes waits until it is closed.
  useEffect(() => passing.current?.setInSight(isInSight), [isInSight]);
  useEffect(() => passing.current?.expect(passed.next), [passed]);

  return swallowed.filter((id) => passed.ids.includes(id)).length;
}

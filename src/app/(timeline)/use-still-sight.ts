import { useLayoutEffect, useRef } from 'react';
import { inSight, leftOf, type Ruler, type Sight, type Spike } from '@/rules/spikes';

type Kept = {
  sight: Sight;
  selected: unknown;
  /** Where the line was left with it. While it is still there, the sight is the same one: going back and forth loses nothing. */
  left: number | null;
};

/** What it gives is for just before the scale changes: what the person was looking at stays where it was. */
export function useStillSight<Dated>(scroller: React.RefObject<HTMLElement | null>, spikes: Spike<Dated>[], ruler: Ruler, selected: Spike<Dated> | undefined) {
  const kept = useRef<Kept | null>(null);

  useLayoutEffect(() => {
    if (!kept.current || kept.current.left !== null) return;
    scroller.current!.scrollTo({ left: leftOf(kept.current.sight, spikes, ruler), behavior: 'instant' });
    kept.current.left = scroller.current!.scrollLeft;
  }, [scroller, spikes, ruler]);

  return () => {
    const { scrollLeft: left, clientWidth: width } = scroller.current!;
    const isStill = kept.current?.left === left && kept.current.selected === selected?.opportunity;
    const sight = isStill ? kept.current!.sight : inSight({ left, width }, spikes, ruler, selected);
    kept.current = { sight, selected: selected?.opportunity, left: null };
  };
}

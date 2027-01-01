import { useEffect, useRef } from 'react';
import { distance, follow, isGoingUp, type Place } from '@/rules/heading';

/** How long the mouse has to stay on a spike to select it, so that crossing the line does not wake all those on the way. */
const intent = 70;
/** How long it has to stop on one that is on its way up to the block. */
const stop = 150;
/** How far it can still move while it is stopped, in pixels: no hand is quite still. */
const still = 3;

type Pointed = {
  id: string;
  timer: ReturnType<typeof setTimeout>;
  /** Where the mouse has to stop, if it was on its way to the block. */
  stopAt: Place | null;
  isSelected: boolean;
};

/**
 * Selects what the mouse points at, once it is clear that the person means it. Leaving it changes nothing.
 * While one is selected, what is on the way up to the block, which speaks of it, has to be stopped on.
 */
export function usePointing(select: (id: string) => void, hasSelected: boolean) {
  /** What is pointed at. It stays here once selected: what was let go of under the mouse is not selected again. */
  const pointed = useRef<Pointed | null>(null);
  const place = useRef<Place | null>(null);
  /** What follows the mouse, to know where it is going. */
  const behind = useRef<Place | null>(null);
  const hasMoved = useRef(false);

  const forget = () => {
    if (pointed.current) clearTimeout(pointed.current.timer);
    pointed.current = null;
  };

  // Browsers also say that the mouse moves when what moves is the page under it, or when a layer closes over the line.
  // So the place is followed all over the page, and the first one says nothing yet.
  useEffect(() => {
    const note = ({ clientX: x, clientY: y }: PointerEvent) => {
      hasMoved.current = place.current !== null && (place.current.x !== x || place.current.y !== y);
      place.current = { x, y };
      behind.current = follow(behind.current ?? place.current, place.current);
    };
    window.addEventListener('pointermove', note, { capture: true });
    return () => {
      window.removeEventListener('pointermove', note, { capture: true });
      forget();
    };
  }, []);

  return {
    /** For each move of the mouse over the line: the `id` of what is under it, if there is something. */
    at: (id: string | undefined) => {
      const now = place.current;
      const stopAt = hasSelected && now && behind.current && isGoingUp(behind.current, now) ? now : null;
      const before = pointed.current;
      if (id === before?.id) {
        const isStopped = before?.stopAt && stopAt && distance(before.stopAt, stopAt) <= still;
        const goesOnAsBefore = before?.stopAt ? isStopped : !stopAt;
        if (!before || before.isSelected || goesOnAsBefore) return;
      }
      forget();
      if (!id || !hasMoved.current) return;
      const pointedNow: Pointed = {
        id,
        stopAt,
        isSelected: false,
        timer: setTimeout(
          () => {
            pointedNow.isSelected = true;
            select(id);
          },
          stopAt ? stop : intent,
        ),
      };
      pointed.current = pointedNow;
    },
    forget,
  };
}

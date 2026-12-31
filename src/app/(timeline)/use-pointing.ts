import { useEffect, useRef } from 'react';

/** How long the mouse has to stay on a spike to select it, so that crossing the line does not wake all those on the way. */
const intent = 70;

type Place = { x: number; y: number };

/** Selects what the mouse points at, once it is clear that the person means it. Leaving it changes nothing. */
export function usePointing(select: (id: string) => void) {
  /** What is pointed at. It stays here once selected: what was let go of under the mouse is not selected again. */
  const pointed = useRef<{ id: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const place = useRef<Place | null>(null);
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
      if (id === pointed.current?.id) return;
      forget();
      if (id && hasMoved.current) pointed.current = { id, timer: setTimeout(() => select(id), intent) };
    },
    forget,
  };
}

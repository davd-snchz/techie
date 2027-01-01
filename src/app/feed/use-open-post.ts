import { useEffect, useLayoutEffect, useRef } from 'react';
import { useEscape } from '../ui/use-escape';
import { keepOpen } from './open-in-tab';

type Given = {
  list: React.RefObject<HTMLElement | null>;
  /** The one that is open, and whether it is among those in sight. */
  open: string | null;
  isInSight: boolean;
  /** Opens this one instead of any other, or none. */
  change: (open: string | null) => void;
  /** Of which list, and whether whoever is in it has an account. */
  address: string;
  hasAccount: boolean;
};

/** The box of a Post in the list. */
export const boxIn = (list: HTMLElement | null, id: string) => list?.querySelector<HTMLElement>(`[data-post="${CSS.escape(id)}"]`);

/** The Post that is open in place in a list, only one at a time: pressing it again or Escape closes it. This tab remembers which one it is. */
export function useOpenPost({ list, open, isInSight, change, address, hasAccount }: Given): (id: string) => void {
  /** Where a Post was when it was pressed, to keep it there while another one closes above it. */
  const pressed = useRef<{ id: string; top: number } | null>(null);

  function toggle(id: string) {
    const box = boxIn(list.current, id);
    pressed.current = box ? { id, top: box.getBoundingClientRect().top } : null;
    change(id === open ? null : id);
  }

  useLayoutEffect(() => {
    if (!pressed.current) return;
    const { id, top } = pressed.current;
    pressed.current = null;
    const box = boxIn(list.current, id);
    if (box) scrollBy({ top: box.getBoundingClientRect().top - top, behavior: 'instant' });
  }, [list, open]);

  useEscape(() => {
    if (!isInSight || !open) return;
    const box = boxIn(list.current, open);
    // What had the focus may go away. One of the two titles is not in sight, and does not get it.
    if (box?.contains(document.activeElement)) {
      for (const title of box.querySelectorAll<HTMLElement>('h2 a')) title.focus({ preventScroll: true });
    }
    toggle(open);
  });

  useEffect(() => keepOpen({ address, hasAccount, open }));

  return toggle;
}

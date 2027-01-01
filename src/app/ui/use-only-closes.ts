import { useRef } from 'react';

/**
 * For what is under a menu: the click that closes it, by pressing out of it, does nothing else. The browser closes it
 * before the click comes, and lets the click go on.
 */
export function useOnlyCloses() {
  /** The menu that was open when the pointer went down. */
  const menu = useRef<Element | null>(null);
  return {
    onPointerDownCapture: () => {
      menu.current = document.querySelector(':popover-open');
    },
    onClickCapture: (event: React.MouseEvent) => {
      const hasClosed = menu.current && !menu.current.matches(':popover-open');
      menu.current = null;
      // The keyboard clicks without a pointer.
      if (!hasClosed || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}

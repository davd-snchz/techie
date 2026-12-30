import { useEffect, useRef } from 'react';

/**
 * The keyboard never gets lost. When the last layer over the view closes, it goes back to what opened it; and when what
 * had it goes away, such as a Star that passes or the panel, it goes to `otherwise`.
 */
export function useKeptFocus(isInSight: boolean, otherwise: () => HTMLElement | null): void {
  const last = useRef<Element | null>(null);
  const wasInSight = useRef(isInSight);

  useEffect(() => {
    const note = ({ target }: FocusEvent) => {
      if (target instanceof Element && !target.closest('dialog')) last.current = target;
    };
    document.addEventListener('focusin', note);
    return () => document.removeEventListener('focusin', note);
  }, []);

  // After every change, because any of them may take away what had it.
  useEffect(() => {
    const isBack = isInSight && !wasInSight.current;
    wasInSight.current = isInSight;
    const isLost = document.activeElement === null || document.activeElement === document.body;
    if (!isInSight || !isLost || !(isBack || last.current?.isConnected === false)) return;
    for (const one of [last.current, otherwise()]) {
      if (one instanceof HTMLElement && one.isConnected) one.focus({ preventScroll: true });
      if (one && document.activeElement === one) return;
    }
  });
}

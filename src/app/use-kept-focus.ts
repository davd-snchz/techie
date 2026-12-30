import { useEffect, useRef, type RefObject } from 'react';

/**
 * The keyboard never gets lost. When the last layer over the view closes, it goes back to what opened it; and when what
 * had it goes away, such as a Star that passes or the panel, it goes to `otherwise`. It is only seen by whoever is using
 * the keyboard, and not after a mouse. A list gives its element: it may be in a layer of its own, and what gets the focus
 * is brought into sight.
 */
export function useKeptFocus(isInSight: boolean, otherwise: () => HTMLElement | null, list?: RefObject<HTMLElement | null>): void {
  const last = useRef<Element | null>(null);
  const wasInSight = useRef(isInSight);
  const byPointer = useRef(false);

  useEffect(() => {
    const note = ({ target }: FocusEvent) => {
      if (target instanceof Element && target.closest('dialog') === (list?.current?.closest('dialog') ?? null)) last.current = target;
    };
    const onPointer = () => void (byPointer.current = true);
    const onKey = () => void (byPointer.current = false);
    const stop = new AbortController();
    const { signal } = stop;
    document.addEventListener('focusin', note, { signal });
    document.addEventListener('pointerdown', onPointer, { capture: true, signal });
    document.addEventListener('keydown', onKey, { capture: true, signal });
    return () => stop.abort();
  }, [list]);

  // After every change, because any of them may take away what had it.
  useEffect(() => {
    const isBack = isInSight && !wasInSight.current;
    wasInSight.current = isInSight;
    const isLost = document.activeElement === null || document.activeElement === document.body;
    if (!isInSight || !isLost || !(isBack || last.current?.isConnected === false)) return;
    for (const one of [last.current, otherwise()]) {
      if (one instanceof HTMLElement && one.isConnected) one.focus({ preventScroll: !list, focusVisible: !byPointer.current });
      if (one && document.activeElement === one) return;
    }
  });
}

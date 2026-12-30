import { useEffect, useEffectEvent } from 'react';

/** Lets go of what is selected in a view with Escape. The one that closes a layer or a menu is not for what is under it. */
export function useEscape(letGo: () => void): void {
  const escape = useEffectEvent(letGo);
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) escape();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}

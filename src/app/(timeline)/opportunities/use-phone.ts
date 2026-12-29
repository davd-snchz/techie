import { useSyncExternalStore } from 'react';

const phone = '(width <= 640px)';

/** Whether a layer fills the screen. The server cannot know, so the styles have to hide what a phone does not show. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => matchMedia(phone).matches, () => false);
}

function subscribe(changed: () => void) {
  const query = matchMedia(phone);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

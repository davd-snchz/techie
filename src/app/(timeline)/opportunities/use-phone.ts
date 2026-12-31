import { useSyncExternalStore } from 'react';

const phone = '(width <= 640px)';

/** Whether it is the screen of a phone. The server cannot know and it is `null`, so there the styles have to hide what does not go. */
export function usePhone(): boolean | null {
  return useSyncExternalStore(subscribe, isPhone, () => null);
}

/** The same, asked once in the browser. */
export function isPhone(): boolean {
  return matchMedia(phone).matches;
}

function subscribe(changed: () => void) {
  const query = matchMedia(phone);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

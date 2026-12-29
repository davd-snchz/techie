import { useSyncExternalStore } from 'react';

/** The time zone of the browser, or nothing while the server draws the page, which cannot know it. */
export function useBrowserTimeZone(): string | null {
  return useSyncExternalStore(neverChanges, browserTimeZone, () => null);
}

const neverChanges = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

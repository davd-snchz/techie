import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { firstOptions, optionsFrom, written, type TimelineOptions } from '@/rules/timeline-options';
import { optionsCookie } from './options-cookie';

/** What was chosen since the page opened. It counts even where the browser keeps nothing. */
let chosen: string | null = null;
const listeners = new Set<() => void>();

/** The options of the Timeline, which the browser remembers. `kept` is the cookie that the server was given. */
export function useTimelineOptions(kept: string | undefined): [TimelineOptions, (change: Partial<TimelineOptions>) => void] {
  // Coming back from another view, what the server sent may be older than what was chosen.
  const now = useSyncExternalStore(
    subscribe,
    () => chosen ?? written(optionsFrom(readCookie(kept))),
    () => written(optionsFrom(kept)),
  );
  const options = useMemo(() => optionsFrom(now), [now]);

  // Also on opening: some browsers forget after a week what a page has written.
  useEffect(() => writeCookie(now), [now]);

  return [
    options,
    (change) => {
      chosen = written({ ...options, ...change });
      listeners.forEach((changed) => changed());
    },
  ];
}

function subscribe(changed: () => void) {
  listeners.add(changed);
  return () => void listeners.delete(changed);
}

const aYear = 60 * 60 * 24 * 365;

/** Some browsers do not even let it be read. Then what the server was given is all there is. */
function readCookie(kept: string | undefined): string | undefined {
  try {
    return document.cookie.match(new RegExp(`(?:^|; )${optionsCookie}=([^;]*)`))?.[1];
  } catch {
    return kept;
  }
}

function writeCookie(options: string) {
  const lasts = options === written(firstOptions) ? 0 : aYear;
  try {
    document.cookie = `${optionsCookie}=${options}; path=/; max-age=${lasts}; samesite=lax`;
  } catch {
    // They still work until the page is closed.
  }
}

import { useEffect, useMemo, useSyncExternalStore } from 'react';

type Kind<Options> = {
  /** Where the browser keeps what `written` writes. A cookie, so that the server already sends what was chosen. */
  cookie: string;
  first: Options;
  written: (options: Options) => string;
  /** What `written` wrote, or the first ones if it is not understood. */
  optionsFrom: (kept: string | undefined) => Options;
};

/** Makes the hook with the options of a view, which the browser remembers. It is given the cookie that the server was given. */
export function keptOptions<Options extends object>({ cookie, first, written, optionsFrom }: Kind<Options>) {
  /** What was chosen since the page opened. It counts even where the browser keeps nothing. */
  let chosen: string | null = null;
  const listeners = new Set<() => void>();

  function subscribe(changed: () => void) {
    listeners.add(changed);
    return () => void listeners.delete(changed);
  }

  return function useKeptOptions(kept: string | undefined): [Options, (change: Partial<Options>) => void] {
    // Coming back from another view, what the server sent may be older than what was chosen.
    const now = useSyncExternalStore(
      subscribe,
      () => chosen ?? written(optionsFrom(readCookie(cookie, kept))),
      () => written(optionsFrom(kept)),
    );
    const options = useMemo(() => optionsFrom(now), [now]);

    // Also on opening: some browsers forget after a week what a page has written.
    useEffect(() => writeCookie(cookie, now, now === written(first) ? 0 : aYear), [now]);

    return [
      options,
      (change) => {
        chosen = written({ ...options, ...change });
        listeners.forEach((changed) => changed());
      },
    ];
  };
}

const aYear = 60 * 60 * 24 * 365;

/** Some browsers do not even let it be read. Then what the server was given is all there is. */
function readCookie(name: string, kept: string | undefined): string | undefined {
  try {
    return document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];
  } catch {
    return kept;
  }
}

function writeCookie(name: string, options: string, lasts: number) {
  try {
    document.cookie = `${name}=${options}; path=/; max-age=${lasts}; samesite=lax`;
  } catch {
    // They still work until the page is closed.
  }
}

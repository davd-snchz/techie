'use client';

import { useEffect, useRef, useState } from 'react';
import type { ExampleStars } from './example-stars';

/** How far below the screen it still is when it is asked for: a quarter of the screen. */
const aboutToBeSeen = '25% 0px';

/** Holds the place of the example Galaxy, and asks for its code only when it is about to be seen. */
export function WhenSeen({ className, now }: { className: string | undefined; now: string }) {
  const place = useRef<HTMLDivElement>(null);
  const [Stars, setStars] = useState<typeof ExampleStars | null>(null);

  useEffect(() => {
    if (Stars) return;
    const near = new IntersectionObserver(
      (seen) => {
        if (!seen.at(-1)?.isIntersecting) return;
        import('./example-stars').then(
          (loaded) => setStars(() => loaded.ExampleStars),
          // Without a connection the page goes on without it, and asks again the next time it is about to be seen.
          () => {},
        );
      },
      { rootMargin: aboutToBeSeen },
    );
    near.observe(place.current!);
    return () => near.disconnect();
  }, [Stars]);

  return (
    <div ref={place} className={className}>
      {Stars && <Stars now={now} />}
    </div>
  );
}

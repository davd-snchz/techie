'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { now } from '@/clock';

/** So that two clocks that disagree a little do not ask all the time. */
const shortest = 1000;

/** When each drawing of the server arrived, by the clock of the browser. Going Back shows one again. */
let arrived = { drawnAt: '', at: 0 };

type Props = {
  /** The moment for which the server drew the Timeline. */
  drawnAt: string;
  /** In how many milliseconds the next day began then. */
  left: number;
};

/** Asks for the Timeline again when the day it counts from is over, or when the person comes back to it later. */
export function NewDay({ drawnAt, left }: Props) {
  const router = useRouter();

  useEffect(() => {
    if (arrived.drawnAt !== drawnAt) arrived = { drawnAt, at: now().getTime() };
    const over = arrived.at + left;
    const timer = setTimeout(() => router.refresh(), Math.max(shortest, over - now().getTime()));
    // The timers of a computer that sleeps do not count meanwhile.
    function onVisibility() {
      if (document.visibilityState === 'visible' && now().getTime() >= over) router.refresh();
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [drawnAt, left, router]);

  return null;
}

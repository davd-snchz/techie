import { useEffect } from 'react';
import { nearer, wheelLeads, wheelTurn } from '@/rules/wheel';

/** The wheel moves the line sideways, and the page once the line is at its end. If it is `off`, always the page. */
export function useWheel(scroller: React.RefObject<HTMLElement | null>, off: boolean) {
  useEffect(() => {
    if (off) return;
    const element = scroller.current!;
    /** Where the line goes, and where it was last left on the way. Browsers round it, so what they say is kept too. */
    let going: { goal: number; at: number; left: number } | null = null;
    let frame = 0;
    let last = -Infinity;

    const stop = () => {
      going = null;
      cancelAnimationFrame(frame);
    };

    const leave = (goal: number, at: number) => {
      element.scrollTo({ left: at, behavior: 'instant' });
      going = at === goal ? null : { goal, at, left: element.scrollLeft };
    };

    const step = (before: number) => (now: number) => {
      // Something else has moved it since, and it wins.
      if (!going || element.scrollLeft !== going.left) return stop();
      leave(going.goal, nearer(going.at, going.goal, Math.max(0, now - before) / 1000));
      if (going) frame = requestAnimationFrame(step(now));
    };

    const onWheel = (event: WheelEvent) => {
      const by = wheelTurn(event, element.clientWidth);
      if (by === null) return stop();
      // With a button down the line is in the hand, and what cannot be prevented already moves the page.
      if (event.buttons !== 0 || !event.cancelable) return;
      const from = going?.goal ?? element.scrollLeft;
      const goal = wheelLeads({ at: from, end: element.scrollWidth - element.clientWidth, by, quiet: event.timeStamp - last });
      if (goal === null) return;
      event.preventDefault();
      last = event.timeStamp;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stop();
        leave(goal, goal);
      } else if (going) {
        going.goal = goal;
      } else {
        going = { goal, at: element.scrollLeft, left: element.scrollLeft };
        frame = requestAnimationFrame(step(performance.now()));
      }
    };

    const listening = new AbortController();
    const { signal } = listening;
    // One that can be prevented has to say so, and React does not.
    element.addEventListener('wheel', onWheel, { passive: false, signal });
    // What the person does next, such as going back to today, does not have to fight with it.
    for (const act of ['pointerdown', 'keydown']) window.addEventListener(act, stop, { capture: true, signal });
    return () => {
      listening.abort();
      stop();
    };
  }, [scroller, off]);
}

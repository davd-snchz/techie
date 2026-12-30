import { useLayoutEffect, useState } from 'react';
import { pulled, sway, type Bends } from '@/rules/bend';
import type { Spike } from '@/rules/spikes';
import type { Shown } from './opportunity-words';
import { restingBlade, speakingBlade } from './spike-shape';

type One = Spike<Shown>;

/**
 * Bends the spikes that are drawn inside an element. It changes their drawing without React, which would have to go
 * over all of them for each frame, and it only runs while something moves.
 */
export function useBend(drawing: React.RefObject<HTMLElement | null>, spikes: One[], spoken: One | undefined) {
  const [hand] = useState(() => new Hand());

  useLayoutEffect(() => {
    hand.holds(drawing.current!, spikes);
    return () => hand.stop();
  }, [hand, drawing, spikes]);

  // The one that begins to speak may be swaying.
  useLayoutEffect(() => hand.redraw(), [hand, spoken]);

  return {
    /** Moves the tip of a spike so many pixels from its place. */
    pull: (spike: One, by: number) => hand.pull(spike, by),
    letGo: () => hand.letGo(),
  };
}

class Hand {
  #drawing: HTMLElement | null = null;
  #spikes: One[] = [];
  #held: One | undefined;
  #goals: ReadonlyMap<One, number> = new Map();
  #bends: Bends<One> = new Map();
  /** The next frame, and when the last one was. */
  #frame: number | null = null;
  #last: number | null = null;

  /** From here on, it bends these ones. Those of before that are still there are left at rest. */
  holds(drawing: HTMLElement, spikes: One[]) {
    this.#drawing = drawing;
    this.#spikes = spikes;
    const bent = new Set([...this.#bends.keys()].map(({ opportunity }) => opportunity.id));
    this.#bends = new Map();
    for (const one of spikes) if (bent.has(one.opportunity.id)) this.#draw(one, 0);
  }

  stop() {
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
    this.#held = undefined;
    this.#goals = new Map();
  }

  pull(spike: One, by: number) {
    if (!this.#spikes.includes(spike)) return;
    this.#held = spike;
    this.#goals = pulled(spike, by, this.#spikes);
    this.#wake();
  }

  letGo() {
    if (!this.#held) return;
    this.#held = undefined;
    this.#goals = new Map();
    this.#wake();
  }

  redraw() {
    this.#become(this.#bends);
  }

  #wake() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#become(new Map([...this.#goals].filter(([, by]) => by !== 0).map(([one, by]) => [one, { by, speed: 0 }])));
    } else if (this.#frame === null) {
      this.#last = null;
      this.#frame = requestAnimationFrame(this.#step);
    }
  }

  #step = (time: number) => {
    const next = sway(this.#bends, this.#goals, this.#last === null ? 1 / 60 : (time - this.#last) / 1000, this.#held);
    this.#last = time;
    this.#frame = next === this.#bends ? null : requestAnimationFrame(this.#step);
    if (next !== this.#bends) this.#become(next);
  };

  #become(bends: Bends<One>) {
    const before = this.#bends;
    this.#bends = bends;
    for (const one of before.keys()) if (!bends.has(one)) this.#draw(one, 0);
    for (const [one, { by }] of bends) this.#draw(one, by);
  }

  /** The one that speaks is drawn twice, and its blade or burst hides while it is not in its place. */
  #draw(one: One, by: number) {
    const { id } = one.opportunity;
    const find = (what: string) => this.#drawing?.querySelector<SVGElement>(what);
    const resting = find(`[data-spike="${id}"]`);
    const speaks = find(`[data-speaks="${id}"]`);
    resting?.setAttribute('d', restingBlade(one, by));
    resting?.style.setProperty('visibility', speaks && by !== 0 ? 'hidden' : '');
    speaks?.querySelector(':scope > path')?.setAttribute('d', speakingBlade(one, by));
    speaks?.querySelector<SVGElement>('[data-tip]')?.style.setProperty('opacity', by === 0 ? '' : '0');
  }
}

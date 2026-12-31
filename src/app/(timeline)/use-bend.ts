import { useLayoutEffect, useState } from 'react';
import { pulled, sway, type Bends } from '@/rules/bend';
import { grow, type Growths } from '@/rules/grow';
import type { Spike } from '@/rules/spikes';
import type { Shown } from './opportunity-words';
import { drawnAs } from './spike-shape';

type One = Spike<Shown>;

/**
 * Bends the spikes that are drawn inside an element, and takes out the one that speaks while the one before goes back in.
 * It changes their drawing without React, which would have to go over them for each frame, and it only runs while
 * something moves.
 */
export function useBend(drawing: React.RefObject<HTMLElement | null>, spikes: One[], spoken: One | undefined) {
  const [hand] = useState(() => new Hand());

  useLayoutEffect(() => {
    hand.holds(drawing.current!, spikes);
    return () => hand.stop();
  }, [hand, drawing, spikes]);

  useLayoutEffect(() => hand.takeOut(spoken), [hand, spoken]);

  return {
    /** Moves the tip of a spike so many pixels from its place. */
    pull: (spike: One, by: number) => hand.pull(spike, by),
    letGo: () => hand.letGo(),
  };
}

class Hand {
  #drawing: HTMLElement | null = null;
  /** By the `id` of their Opportunity, which lasts longer than they do: another scale makes new ones. */
  #spikes: ReadonlyMap<string, One> = new Map();
  #held: One | undefined;
  #goals: ReadonlyMap<One, number> = new Map();
  #bends: Bends<One> = new Map();
  #out: string | undefined;
  /** There are none until the first one speaks, which is already out. */
  #growths: Growths<string> | null = null;
  /** The next frame, and when the last one was. */
  #frame: number | null = null;
  #last: number | null = null;

  /** From here on, it moves these ones. Those of before that are still there are left straight, and go on growing. */
  holds(drawing: HTMLElement, spikes: One[]) {
    const bent = [...this.#bends.keys()].map(({ opportunity }) => opportunity.id);
    this.#drawing = drawing;
    this.#spikes = new Map(spikes.map((one) => [one.opportunity.id, one]));
    this.#bends = new Map();
    if (this.#growths) this.#growths = new Map([...this.#growths].filter(([id]) => this.#spikes.has(id)));
    for (const id of bent) this.#draw(id);
  }

  stop() {
    this.#rest();
    this.#held = undefined;
    this.#goals = new Map();
  }

  /** This one comes out, and any other goes back in. */
  takeOut(spike: One | undefined) {
    const before = this.#out;
    this.#out = spike?.opportunity.id;
    this.#growths ??= this.#allOut();
    // React has just drawn them as if they had arrived.
    for (const id of new Set([before, this.#out])) if (id) this.#draw(id);
    this.#wake();
  }

  pull(spike: One, by: number) {
    if (this.#spikes.get(spike.opportunity.id) !== spike) return;
    this.#held = spike;
    this.#goals = pulled(spike, by, [...this.#spikes.values()]);
    this.#wake();
  }

  letGo() {
    if (!this.#held) return;
    this.#held = undefined;
    this.#goals = new Map();
    this.#wake();
  }

  #allOut(): Growths<string> {
    return new Map(this.#out ? [[this.#out, { grown: 1, speed: 0 }]] : []);
  }

  #rest() {
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
  }

  #wake() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#rest();
      const bends = new Map([...this.#goals].filter(([, by]) => by !== 0).map(([one, by]) => [one, { by, speed: 0 }]));
      this.#become(bends, this.#allOut());
    } else if (this.#frame === null) {
      this.#last = null;
      this.#frame = requestAnimationFrame(this.#step);
    }
  }

  #step = (time: number) => {
    const seconds = this.#last === null ? 1 / 60 : (time - this.#last) / 1000;
    this.#last = time;
    const growths = this.#growths ?? this.#allOut();
    const [bends, grown] = [sway(this.#bends, this.#goals, seconds, this.#held), grow(growths, this.#out, seconds)];
    const moves = bends !== this.#bends || grown !== growths;
    this.#frame = moves ? requestAnimationFrame(this.#step) : null;
    if (moves) this.#become(bends, grown);
  };

  #become(bends: Bends<One>, growths: Growths<string>) {
    const moved = [...this.#bends.keys(), ...bends.keys()].map(({ opportunity }) => opportunity.id);
    const grown = [...(this.#growths?.keys() ?? []), ...growths.keys()];
    this.#bends = bends;
    this.#growths = growths;
    for (const id of new Set([...moved, ...grown])) this.#draw(id);
  }

  /** The blade or burst of the one that is out hides while it is not in its place. */
  #draw(id: string) {
    const spike = this.#spikes.get(id);
    const drawing = this.#drawing?.querySelector(`[data-drawn="${id}"]`);
    if (!spike || !drawing) return;
    const by = this.#bends.get(spike)?.by ?? 0;
    const { blade, around, tip, tipIs } = drawnAs(spike, this.#growths?.get(id)?.grown ?? 0, by);
    const behind = drawing.querySelector('[data-around]')!;
    behind.setAttribute('d', blade);
    behind.setAttribute('opacity', String(around));
    drawing.querySelector('[data-spike]')!.setAttribute('d', blade);
    const end = drawing.querySelector<SVGElement>('[data-tip]')!;
    end.setAttribute('transform', tip);
    end.setAttribute('visibility', tipIs);
    end.style.opacity = by === 0 ? '' : '0';
  }
}

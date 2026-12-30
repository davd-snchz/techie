import type { Arm } from '@/rules/galaxy';
import { fallAt, waitOf } from '@/rules/galaxy-fall';
import type { Look } from './look';
import type { Falling } from './scene';
import type { StarDate } from './star';

/** An Opportunity that has passed, with only what its Star needs to fall. */
export type Fallen = { id: string; arm: Arm; name: StarDate['name'] };

/** From where a Star falls: how far from the centre of the disc it is, and how far its points go. */
type Start = Pick<Falling, 'arm' | 'date' | 'radius' | 'reach'>;

/** The Stars that are falling into the Black Hole. */
export function createFalls({ fall }: Look) {
  let falling: (Start & { waits: number })[] = [];
  /** In times of what one takes to fall. */
  let time = 0;
  let whenDone = () => {};

  /** With less motion they are gone at once. */
  function finish() {
    if (falling.length === 0) return;
    falling = [];
    whenDone();
  }

  return {
    /** They fall one after another, and `done` is called when none is left. */
    begin(starts: Start[], done: () => void) {
      falling = starts.map((start, index) => ({ ...start, waits: waitOf(index, starts.length) }));
      time = 0;
      whenDone = done;
    },
    finish,
    /** Moves them on, and says whether any is still falling. */
    advance(seconds: number): boolean {
      if (falling.length === 0) return false;
      time += seconds / fall.seconds;
      if (falling.every(({ waits }) => time >= waits + 1)) finish();
      return falling.length > 0;
    },
    now: (): Falling[] =>
      falling
        .filter(({ waits }) => time < waits + 1)
        .map(({ waits, radius, ...start }) => ({ ...start, ...fallAt(radius, fall.ease(time - waits)) })),
  };
}

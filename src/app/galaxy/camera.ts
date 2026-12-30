import type { Spot } from '@/rules/galaxy';

/**
 * From where the disc is seen: how much it has turned, how much it leans, both in radians, the size of the screen, and
 * how far the disc has moved from its middle, to make room for something.
 */
export type View = { turned: number; slant: number; width: number; height: number; moved: Spot };

/** On the screen, from the centre of the Galaxy. `scale` says how much larger it looks for being near. */
export type Seen = Spot & { scale: number };

/** How far the eye is from the centre of the disc, in its units. */
const eye = 1500;
const phone = 640;

export const isPhone = ({ width }: Pick<View, 'width'>) => width <= phone;

/** About 66 degrees from above, and 49 on a phone, where the screen is tall. */
export const usualSlant = (width: number): number => (isPhone({ width }) ? 0.85 : 1.15);

/** The pixels in a unit of the disc. */
export const unitOf = ({ width, height }: View): number => Math.min(width / (isPhone({ width }) ? 700 : 980), height / 900);

/** How much larger than their size the Stars are drawn. They change less than the disc, so that they are always seen well. */
export const starScale = (view: View): number => Math.min(1.5, Math.max(isPhone(view) ? 0.62 : 0.8, unitOf(view)));

/** From the disc to the screen. */
export function lookAt({ x, y }: Spot, view: View): Seen {
  const { turned, slant } = view;
  const across = x * Math.cos(turned) - y * Math.sin(turned);
  const along = x * Math.sin(turned) + y * Math.cos(turned);
  const scale = eye / Math.max(eye / 5, eye - along * Math.sin(slant));
  const unit = unitOf(view) * scale;
  return { x: across * unit, y: along * Math.cos(slant) * unit, scale };
}

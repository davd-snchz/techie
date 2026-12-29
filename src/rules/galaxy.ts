import type { Category } from './opportunity';

export const arms = ['study', 'work', 'compete', 'meet'] as const;
export type Arm = (typeof arms)[number];

const armOfCategory: Record<Category, Arm> = {
  scholarship: 'study',
  course: 'study',
  internship: 'work',
  job: 'work',
  hackathon: 'compete',
  other: 'compete',
  talk: 'meet',
  meetup: 'meet',
};

/** The Arm of the Galaxy that holds an Opportunity. Without a Category, that of "other". */
export const armOf = (category: Category | null): Arm => armOfCategory[category ?? 'other'];

const power = 0.75;

/**
 * How far from the Black Hole a Star sits: 0 is now and 1 the edge of the Galaxy, which is as far as the days that
 * fit. It is nearly true to time, with a little more room for what is close.
 */
export const distance = (daysLeft: number, daysThatFit: number): number => (daysLeft / daysThatFit) ** power;

export type Period = 'week' | 'month' | 'year';

/** The days that fit in each period. There are a few more than in its name, so that its last day is not at the very edge. */
export const periods: Record<Period, number> = { week: 9, month: 38, year: 400 };

/**
 * The days that fit after coming closer by a factor: with 2, everything is twice as far from the Black Hole, and with
 * less than 1 it is nearer. It goes from a week to a year, or to where it already was if a Star took it further.
 */
export const closer = (daysThatFit: number, factor: number): number =>
  Math.min(Math.max(periods.year, daysThatFit), Math.max(periods.week, daysThatFit / factor ** (1 / power)));

/** The disc, in units of its own. The screen decides how large one is. */
export const hole = 54;
export const nearest = 84;
export const edge = 430;

/** How far from the centre of the disc a date is. */
export const radiusOf = (daysLeft: number, daysThatFit: number): number => nearest + (edge - nearest) * distance(daysLeft, daysThatFit);

export type Spot = { x: number; y: number };

const golden = (1 + Math.sqrt(5)) / 2;
const aQuarter = Math.PI / 2;

/** Where an Arm is at that distance from the centre. It is a golden curve: a quarter turn each time the distance grows by φ. */
export function spotOn(arm: Arm, radius: number): Spot {
  const angle = (arms.indexOf(arm) + Math.log(radius / hole) / Math.log(golden)) * aQuarter;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

/** `reach` is how far from its centre the points of a Star go. */
type Body = { arm: Arm; daysLeft: number; reach: number };

/** With more Opportunities, only the first ones are in the Galaxy. */
export const mostStars = 200;

const step = 4;
const aLittle = 48;
const furthest = 160;

/**
 * How much of what they reach is kept between two Stars. Their points are thin and only touch when they are closer
 * than the last one, but with room they do not even cross.
 */
const spacings = [0.8, 0.6, 0.4];

/**
 * How much each Star moves outwards along its Arm so as not to touch another. They come in the order of who speaks
 * first, and each one gives way to those before it, and all of them to those that are already `there`, which have been
 * moved by their own push. It is heavy: once for each change, and not in every frame.
 */
export function movedApart(stars: readonly Body[], daysThatFit: number, there: readonly (Body & { push: number })[] = []): number[] {
  let pushes: number[] = [];
  for (const spacing of spacings) {
    pushes = pushedBy(spacing, stars, daysThatFit, there);
    if (pushes.every((push) => push <= aLittle)) break;
  }
  return pushes;
}

/** If there is no room nearby for one, it stays where there is most. */
function pushedBy(spacing: number, stars: readonly Body[], daysThatFit: number, there: readonly (Body & { push: number })[]): number[] {
  const taken: (Spot & { radius: number; reach: number })[] = there.map(({ arm, daysLeft, reach, push }) => {
    const radius = radiusOf(daysLeft, daysThatFit) + push;
    return { ...spotOn(arm, radius), radius, reach };
  });
  return stars.map(({ arm, daysLeft, reach }) => {
    const own = radiusOf(daysLeft, daysThatFit);
    let best = { push: 0, room: -1, spot: spotOn(arm, own) };
    for (let push = 0; push <= furthest && best.room < 1; push += step) {
      const radius = own + push;
      const spot = spotOn(arm, radius);
      let room = 1;
      for (const other of taken) {
        const need = (reach + other.reach) * spacing;
        // Most are too far to touch, and their distance from the centre already says so.
        if (Math.abs(other.radius - radius) < need * room) room = Math.min(room, Math.hypot(other.x - spot.x, other.y - spot.y) / need);
      }
      if (room > best.room) best = { push, room, spot };
    }
    taken.push({ ...best.spot, radius: own + best.push, reach });
    return best.push;
  });
}

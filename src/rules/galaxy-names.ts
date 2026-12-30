export type Box = { left: number; top: number; right: number; bottom: number };

/** The name of a Star with its count: where the Star is on the screen, how far from it to write, and what it takes. */
export type Name = { x: number; y: number; gap: number; width: number; height: number };

const sides = ['right', 'left', 'below', 'above', 'below-right', 'above-right', 'below-left', 'above-left'] as const;
export type Side = (typeof sides)[number];

export type PlacedName = { side: Side; box: Box };

type Around = {
  screen: Box;
  /** What a name does not cover. Only the first one does, if it has no other place. */
  stars: readonly Box[];
  /** What a name is not over either, piece by piece. It bothers the first one less than a Star. */
  lines?: readonly Box[];
  /** Where nothing is ever written, if it can be avoided: the Black Hole and the buttons. */
  closed: readonly Box[];
  /** The side that each name had. */
  before: readonly (Side | undefined)[];
  /**
   * While all of them move, how much more room a name needs around it to go where it was not. What has just enough
   * would be written only for a moment.
   */
  spare?: number;
  /** While all of them move, where the first one was written. */
  first?: Box;
};

/**
 * Where each name is written, next to its Star. They come in the order of who speaks first, and a name that does not
 * fit is left out, except the first: it is always written, at the edge if its Star is out of the screen.
 */
export function placeNames(names: readonly Name[], { screen, stars, lines = [], closed, before, spare = 0, first }: Around): (PlacedName | null)[] {
  const taken = [...closed, ...stars, ...lines];
  return names.map((name, index) => {
    const last = before[index];
    const options = [...(last ? [last] : []), ...sides].map((side) => ({ side, box: boxAt(side, name) }));
    const free = options.find(({ side, box }) => {
      const needed = side === last ? box : widened(box, spare);
      // Its own Star goes with it, and each place is already as far from it as it has to be.
      return isInside(needed, screen) && !taken.some((other) => overlap(needed, other) && !isIn(name, other));
    });
    const placed = free ?? (index === 0 ? squeezed(options, screen, [...closed, itsStar(name)], stars, first) : null);
    if (placed) taken.push(placed.box);
    return placed;
  });
}

export const overlap = (one: Box, other: Box): boolean =>
  one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;

export const isInside = (box: Box, screen: Box): boolean =>
  box.left >= screen.left && box.right <= screen.right && box.top >= screen.top && box.bottom <= screen.bottom;

const isIn = ({ x, y }: Name, { left, top, right, bottom }: Box): boolean => x >= left && x <= right && y >= top && y <= bottom;

/** What a Star takes, which its own name never covers. */
const itsStar = ({ x, y, gap }: Name): Box => ({ left: x - gap / 2, top: y - gap / 2, right: x + gap / 2, bottom: y + gap / 2 });

/** Inside the screen, over nothing closed if it can be, and over as few Stars as it can or, if it `was` somewhere, as close to there as it can. */
function squeezed(options: PlacedName[], screen: Box, closed: readonly Box[], stars: readonly Box[], was: Box | undefined): PlacedName {
  const over = (box: Box, others: readonly Box[]) => others.filter((other) => overlap(box, other));
  const within = options.map(({ side, box }) => ({ side, box: pushedInto(screen, box) }));
  // At an edge, the place of all of them may be closed. Beside what closes it there may be room.
  const beside = within.flatMap(({ side, box }) => over(box, closed).flatMap((other) => around(box, other).map((place) => ({ side, box: place }))));
  const open = [within, beside]
    .map((places) => places.filter(({ box }) => isInside(box, screen) && over(box, closed).length === 0))
    .find((places) => places.length > 0);

  const places = open ?? within;
  const covers = ({ box }: PlacedName) => over(box, stars).length;
  const away = ({ box }: PlacedName) => Math.hypot(box.left - was!.left, box.top - was!.top);
  const worse = was ? away : covers;
  return places.reduce((best, place) => (worse(place) < worse(best) ? place : best));
}

export const widened = ({ left, top, right, bottom }: Box, by: number): Box => ({ left: left - by, top: top - by, right: right + by, bottom: bottom + by });

function boxAt(side: Side, { x, y, gap, width, height }: Name): Box {
  // Nothing reaches as far on the corners of a Star.
  const corner = gap / 2;
  const left = {
    right: x + gap,
    left: x - gap - width,
    below: x - width / 2,
    above: x - width / 2,
    'below-right': x + corner,
    'above-right': x + corner,
    'below-left': x - corner - width,
    'above-left': x - corner - width,
  }[side];
  const top = {
    right: y - height / 2,
    left: y - height / 2,
    below: y + gap,
    above: y - gap - height,
    'below-right': y + corner,
    'below-left': y + corner,
    'above-right': y - corner - height,
    'above-left': y - corner - height,
  }[side];
  return { left, top, right: left + width, bottom: top + height };
}

/** The same box to the left of another, above, to its right and below. */
function around(box: Box, other: Box): Box[] {
  return [moved(box, other.left - box.right, 0), moved(box, 0, other.top - box.bottom), moved(box, other.right - box.left, 0), moved(box, 0, other.bottom - box.top)];
}

const moved = ({ left, top, right, bottom }: Box, across: number, down: number): Box => ({
  left: left + across,
  top: top + down,
  right: right + across,
  bottom: bottom + down,
});

function pushedInto(screen: Box, box: Box): Box {
  const across = Math.max(screen.left - box.left, 0) + Math.min(screen.right - box.right, 0);
  const down = Math.max(screen.top - box.top, 0) + Math.min(screen.bottom - box.bottom, 0);
  return moved(box, across, down);
}

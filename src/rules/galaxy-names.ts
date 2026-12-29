export type Box = { left: number; top: number; right: number; bottom: number };

/** The name of a Star with its count: where the Star is on the screen, how far from it to write, and what it takes. */
export type Name = { x: number; y: number; gap: number; width: number; height: number };

const sides = ['right', 'left', 'below', 'above'] as const;
export type Side = (typeof sides)[number];

export type PlacedName = { side: Side; box: Box };

type Around = {
  screen: Box;
  /** What a name does not cover. Only the first one does, if it has no other place. */
  stars: readonly Box[];
  /** Where nothing is ever written, if it can be avoided: the Black Hole and the buttons. */
  closed: readonly Box[];
  /** The side that each name had. */
  before: readonly (Side | undefined)[];
};

/**
 * Where each name is written, next to its Star. They come in the order of who speaks first, and a name that does not
 * fit is left out, except the first: it is always written, at the edge if its Star is out of the screen.
 */
export function placeNames(names: readonly Name[], { screen, stars, closed, before }: Around): (PlacedName | null)[] {
  const taken = [...closed, ...stars];
  return names.map((name, index) => {
    const last = before[index];
    const options = [...(last ? [last] : []), ...sides].map((side) => ({ side, box: boxAt(side, name) }));
    const free = options.find(({ box }) => isInside(box, screen) && !taken.some((other) => overlap(box, other)));
    const placed = free ?? (index === 0 ? squeezed(options, screen, closed) : null);
    if (placed) taken.push(placed.box);
    return placed;
  });
}

export const overlap = (one: Box, other: Box): boolean =>
  one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;

export const isInside = (box: Box, screen: Box): boolean =>
  box.left >= screen.left && box.right <= screen.right && box.top >= screen.top && box.bottom <= screen.bottom;

function squeezed(options: PlacedName[], screen: Box, closed: readonly Box[]): PlacedName {
  const within = options.map(({ side, box }) => ({ side, box: pushedInto(screen, box) }));
  return within.find(({ box }) => !closed.some((other) => overlap(box, other))) ?? within[0]!;
}

function boxAt(side: Side, { x, y, gap, width, height }: Name): Box {
  const left = { right: x + gap, left: x - gap - width, below: x - width / 2, above: x - width / 2 }[side];
  const top = { right: y - height / 2, left: y - height / 2, below: y + gap, above: y - gap - height }[side];
  return { left, top, right: left + width, bottom: top + height };
}

function pushedInto(screen: Box, box: Box): Box {
  const across = Math.max(screen.left - box.left, 0) + Math.min(screen.right - box.right, 0);
  const down = Math.max(screen.top - box.top, 0) + Math.min(screen.bottom - box.bottom, 0);
  return { left: box.left + across, top: box.top + down, right: box.right + across, bottom: box.bottom + down };
}

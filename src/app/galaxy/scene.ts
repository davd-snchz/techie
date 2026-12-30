import { arms, edge, hole, nearest, radiusOf, spotOn, type Arm, type Spot } from '@/rules/galaxy';
import { isInside, overlap, placeNames, type Box, type Side } from '@/rules/galaxy-names';
import { alongTheArm, starsOf, type Along } from '@/rules/galaxy-thread';
import type { DateName } from '@/rules/next-date';
import { lookAt, starScale, unitOf, type Seen, type View } from './camera';
import { datesIn, type Star, type StarDate } from './star';

/** The words of the Galaxy that are not of any Star. */
export type Signs = { arms: Record<Arm, string>; distances: { days: number; words: string }[] };

/**
 * A Star that is somewhere on its Arm: that of the Next Date of an Opportunity or, if it is selected, of another one.
 * `reach` is how far its points go, before the screen makes it larger or smaller.
 */
export type Floating = { star: Star; date: StarDate; radius: number; reach: number };

/** A Star on its way into the Black Hole, stretched towards the centre. */
export type Falling = { arm: Arm; date: Pick<StarDate, 'name' | 'daysLeft' | 'urgent'>; radius: number; reach: number; long: number; wide: number };

type Size = { width: number; height: number };

/** What the words take, which only a canvas knows. */
export type Measure = { name: (star: Star) => Size; sign: (words: string) => Size; title: (words: string) => Size; snippet: (star: Star, date: StarDate) => Size };

/** `quiet` is for all but the one that is selected and the one under the pointer. */
export type StarSeen = { star: Star; date: StarDate; x: number; y: number; reach: number; quiet: boolean; isChosen: boolean };

/** All that is seen at one moment, in pixels from the centre of the Galaxy. It is what `paint` draws. */
export type Scene = {
  arms: Spot[][];
  hole: number;
  /** The two halves of the thin ring: behind the Black Hole and in front of it. */
  ring: { behind: Spot[]; before: Spot[] };
  /** What joins the dates of the one that is selected. `left` goes from 1, where it starts, to 0, at the date it leads to. */
  along: { is: Along['is']; leavesTheHole: boolean; urgent: boolean; line: (Seen & { left: number })[] }[];
  /** The furthest from the eye first. */
  stars: StarSeen[];
  /** `clear` is for the one that is always written, which may be over a Star. */
  names: { star: Star; side: Side; box: Box; clear: boolean; quiet: boolean }[];
  /** Beside the Star that is selected, if it is applied to. */
  check: Spot | null;
  /** The Star under the pointer. */
  pointed: StarSeen | null;
  /** What it says. The Next Date of the one that is selected has a whole panel, and says nothing here. */
  snippet: { star: Star; date: StarDate; side: Side; box: Box } | null;
  falling: (Spot & Pick<Falling, 'date' | 'reach' | 'long' | 'wide'>)[];
  /** What the Black Hole says while it is under the pointer. */
  passed: { words: string; box: Box } | null;
  signs: { kind: 'arm' | 'distance'; words: string; x: number; y: number }[];
};

/** Further than this along its Arm, nothing is drawn. It is out of most screens. */
const reachOfArms = 893;
const namesWritten = 8;
const margin = 8;
/** How far from a Star a mouse still points at it, and a finger touches it. */
export const near = { mouse: 24, touch: 30 };
/** How far the check goes from its middle. */
export const checkReach = 9;
/** The tail of an Event that lasts very little is still seen. */
const shortestTail = 40;

type Given = {
  view: View;
  daysThatFit: number;
  /** In the order of who speaks first. */
  floating: readonly Floating[];
  /** The one that is selected, with the Stars of its other dates. */
  selected: { id: string; others: readonly Floating[] } | null;
  falling: readonly Falling[];
  /** How many have passed, in words. */
  passed: string;
  /** Where the mouse is. */
  pointer: Spot | null;
  signs: Signs | null;
  measure: Measure;
  /** What covers the Galaxy, such as its buttons, from the middle of the screen. */
  covered: readonly Box[];
  /** The last scene. The names and the snippet stay on the side that they had. */
  before: Scene | null;
};

/** Works out what is seen. It draws nothing, and remembers nothing. */
export function compose({ view, daysThatFit, floating, selected, falling, passed, pointer, signs, measure, covered, before }: Given): Scene {
  const unit = unitOf(view);
  const scale = starScale(view);
  const screen = screenOf(view);
  const holeReach = hole * unit;
  const closed = [around({ x: 0, y: 0 }, holeReach), ...covered.map((box) => withMargin(fromCentre(box, view)))];

  const isSelected = ({ star }: { star: Star }) => star.id === selected?.id;
  const place = (one: Floating) => {
    const spot = lookAt(spotOn(one.star.arm, Math.min(one.radius, reachOfArms)), view);
    return { ...one, ...spot, reach: one.reach * scale * spot.scale, quiet: !!selected && !isSelected(one), isChosen: isSelected(one), isThere: one.radius <= reachOfArms };
  };
  const seen = floating.map(place);
  const there = [...seen, ...(selected?.others.map(place) ?? [])]
    .filter(({ isThere }) => isThere)
    .toSorted((one, other) => one.scale - other.scale);
  const inHole = !!pointer && isInHole({ hole: holeReach, stars: there }, pointer);
  const pointed = pointer && !inHole ? starAt(there, pointer, near.mouse) : null;
  if (pointed) pointed.quiet = false;
  const speaks = pointed && !(pointed.isChosen && isNext(pointed)) ? pointed : null;

  const chosen = seen.find(isSelected);
  const check = chosen?.isThere && chosen.star.status === 'applied' ? besideStar(chosen) : null;
  // A little less than the points, which are thin.
  const starBoxes = [...there.map((star) => around(star, star.reach * 0.7)), ...(check ? [around(check, checkReach)] : [])];

  const along = chosen ? joined(chosen.star, [chosen, ...selected!.others], view, { daysThatFit, holeReach }) : [];
  const isOnScreen = ({ x, y, isThere }: (typeof seen)[number]) => isThere && isInside(around({ x, y }, 0), withMargin(screen));
  // The first one is written even if its Star is not on the screen, and the one that is selected chooses its place next.
  const named = seen
    .filter((star, index) => index === 0 || isOnScreen(star))
    .toSorted((one, other) => Number(other === seen[0]) - Number(one === seen[0]) || Number(other === chosen) - Number(one === chosen))
    .slice(0, namesWritten);
  // The panel already has the name of the one that is selected, so it is not written where there is no room.
  const isInTheWay = (star: { isChosen: boolean }, box: Box) => star.isChosen && closed.some((other) => overlap(box, other));
  const sides = new Map(before?.names.map(({ star, side }) => [star.id, side]));
  const names = placeNames(
    named.map(({ star, x, y, reach }) => ({ x, y, gap: gapOf(reach), ...measure.name(star) })),
    { screen, stars: starBoxes, lines: along.flatMap(({ line }) => boxesOf(line)), closed, before: named.map(({ star }) => sides.get(star.id)) },
  ).flatMap((placed, index) => (placed && !isInTheWay(named[index]!, placed.box) ? [{ star: named[index]!.star, ...placed, clear: index === 0, quiet: named[index]!.quiet }] : []));

  const holeSnippet = inHole ? passedSnippet(passed, { screen, closed, measure, holeReach, taken: [...starBoxes, ...names.map(({ box }) => box)] }) : null;

  return {
    arms: arms.map((arm) => curve(arm, view)),
    hole: holeReach,
    ring: { behind: halfRing(Math.PI, view), before: halfRing(0, view) },
    along,
    stars: there,
    // The snippet says the same, and more.
    names: names.filter(({ star }) => !(speaks && isNext(speaks) && star.id === speaks.star.id)),
    check,
    pointed,
    snippet: speaks && snippetOf(speaks, { screen, closed, measure, before }),
    falling: falling.map(({ arm, radius, reach, ...one }) => {
      const spot = lookAt(spotOn(arm, radius), view);
      return { ...one, ...spot, reach: reach * scale * spot.scale };
    }),
    passed: holeSnippet,
    signs: signs ? placeSigns(signs, { view, daysThatFit, screen, measure, taken: [...closed, ...starBoxes, ...names.map(({ box }) => box), ...(holeSnippet ? [holeSnippet.box] : [])] }) : [],
  };
}

const isNext = ({ star, date }: { star: Star; date: StarDate }) => star.name === date.name;

const gapOf = (reach: number) => reach * 0.8 + 6;

const besideStar = ({ x, y, reach }: Spot & { reach: number }): Spot => ({ x: x + reach * 0.6 + checkReach / 2, y: y - reach * 0.6 - checkReach / 2 });

/** The Star at a place or, around it, the closest one. */
export function starAt<Placed extends Spot & { reach: number }>(stars: readonly Placed[], { x, y }: Spot, around: number): Placed | null {
  let closest: Placed | null = null;
  let least = around;
  for (const star of stars) {
    const away = Math.hypot(star.x - x, star.y - y) - star.reach * 0.3;
    if (away < least) [closest, least] = [star, away];
  }
  return closest;
}

/** Whether a place is in the Black Hole. A Star that is over it goes first, but only where it is drawn. */
export const isInHole = ({ hole, stars }: { hole: number; stars: readonly (Spot & { reach: number })[] }, { x, y }: Spot): boolean =>
  Math.hypot(x, y) < hole && !stars.some((star) => Math.hypot(star.x - x, star.y - y) < star.reach * 0.7);

type Free = { screen: Box; closed: Box[]; measure: Measure; before: Scene | null };

/** It may be over anything but the Black Hole and the buttons. */
function snippetOf({ star, date, x, y, reach }: StarSeen, { screen, closed, measure, before }: Free): Scene['snippet'] {
  const last = before?.snippet;
  const side = last?.star.id === star.id && last.date.name === date.name ? last.side : undefined;
  const [placed] = placeNames([{ x, y, gap: gapOf(reach), ...measure.snippet(star, date) }], { screen, stars: [], closed, before: [side] });
  return placed ? { star, date, ...placed } : null;
}

type AroundTheHole = Pick<Free, 'screen' | 'closed' | 'measure'> & { holeReach: number; taken: Box[] };

/** Beside the Black Hole, and over no name if it can be, because it could seem to be about that one. */
function passedSnippet(words: string, { screen, closed, measure, holeReach, taken }: AroundTheHole): Scene['passed'] {
  const [placed] = placeNames([{ x: 0, y: 0, gap: holeReach + margin, ...measure.title(words) }], { screen, stars: taken, closed, before: [] });
  return placed ? { words, box: placed.box } : null;
}

/** The dates of an Opportunity that are Stars only while it is selected. */
export const otherStarsOf = (star: Star): StarDate[] => starsOf(datesIn(star)).filter((date) => !isNext({ star, date }));

/** How far along the Arm each date of an Opportunity is, given its Stars. Where an Event with a tail ends there is none. */
function radiusIn(stars: readonly Floating[], daysThatFit: number): (name: DateName) => number {
  const known = new Map(stars.map(({ date, radius }) => [date.name, radius]));
  const ends = stars[0]!.star.others.find(({ name }) => name === 'ends');
  if (ends && !known.has('ends')) known.set('ends', Math.max(radiusOf(ends.daysLeft, daysThatFit), known.get('starts')! + shortestTail));
  return (name) => known.get(name)!;
}

const smooth = 90;

/** Where a blade begins that comes out from behind the Black Hole. */
const insideTheHole = hole * 0.8;

/** What a line takes, piece by piece. */
const boxesOf = (line: Spot[]): Box[] =>
  line.slice(1).map((to, index) => {
    const from = line[index]!;
    return { left: Math.min(from.x, to.x), top: Math.min(from.y, to.y), right: Math.max(from.x, to.x), bottom: Math.max(from.y, to.y) };
  });

/** What joins the dates of an Opportunity, along its Arm however much it winds. */
function joined(star: Star, stars: readonly Floating[], view: View, { daysThatFit, holeReach }: { daysThatFit: number; holeReach: number }): Scene['along'] {
  const dates = datesIn(star);
  const radius = radiusIn(stars, daysThatFit);
  return alongTheArm(dates, star.status).map(({ is, from, to }) => {
    const [start, end] = [from ? radius(from) : insideTheHole, radius(to)];
    const line = Array.from({ length: smooth + 1 }, (_, step) => {
      const far = start * (end / start) ** (step / smooth);
      return { far, ...lookAt(spotOn(star.arm, far), view), left: 1 - step / smooth };
    });
    // It comes out of the Black Hole only once, even if its curve goes behind it again.
    const out = from ? 0 : Math.max(0, line.findLastIndex(({ x, y }) => Math.hypot(x, y) < holeReach));
    return { is, leavesTheHole: !from, urgent: dates.find(({ name }) => name === to)!.urgent, line: line.slice(out).filter(({ far }) => far <= reachOfArms) };
  });
}

/** Whether every date of an Opportunity is on the screen, with nothing over it. */
export function areSeen(stars: readonly Floating[], { view, daysThatFit, covered }: Pick<Given, 'view' | 'daysThatFit' | 'covered'>): boolean {
  const { star } = stars[0]!;
  const radius = radiusIn(stars, daysThatFit);
  const screen = screenOf(view);
  const over = covered.map((box) => fromCentre(box, view));
  return datesIn(star).every(({ name }) => {
    if (radius(name) > reachOfArms) return false;
    const spot = lookAt(spotOn(star.arm, radius(name)), view);
    const reach = stars.find(({ date }) => date.name === name)?.reach ?? 0;
    const box = around(spot, reach * starScale(view) * spot.scale);
    return isInside(box, screen) && !over.some((other) => overlap(box, other));
  });
}

/** What is seen of the disc, without what is next to the edge of the screen. */
const screenOf = (view: View): Box => {
  const [x, y] = [view.width / 2 - margin, view.height / 2 - margin];
  return fromCentre({ left: -x, top: -y, right: x, bottom: y }, view);
};

/** The same box from the centre of the Galaxy, which may not be in the middle of the screen. */
const fromCentre = ({ left, top, right, bottom }: Box, { moved: { x, y } }: View): Box => ({ left: left - x, top: top - y, right: right - x, bottom: bottom - y });

const withMargin = ({ left, top, right, bottom }: Box): Box => ({ left: left - margin, top: top - margin, right: right + margin, bottom: bottom + margin });

const around = ({ x, y }: Spot, reach: number): Box => ({ left: x - reach, top: y - reach, right: x + reach, bottom: y + reach });

function curve(arm: Arm, view: View): Seen[] {
  const spots = [];
  for (let radius = hole; radius < reachOfArms; radius *= 1.02) spots.push(lookAt(spotOn(arm, radius), view));
  return spots;
}

/** Around the Black Hole, inside the closest Star. It is round, so it does not matter how much the disc has turned. */
function halfRing(from: number, view: View): Seen[] {
  const steps = 40;
  return Array.from({ length: steps + 1 }, (_, step) => onCircle(nearest, from + (step / steps) * Math.PI, view));
}

const onCircle = (radius: number, angle: number, view: View): Seen =>
  lookAt({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) }, { ...view, turned: 0 });

/** Where a distance may be written, in degrees: first at the top, which is further from the eye and emptier. */
const aroundTheHole = [-62, -118, 62, 118, -90, 90, -35, -145, 35, 145, 0, 180];

type Room = { view: View; daysThatFit: number; screen: Box; measure: Measure; taken: Box[] };

/** The names of the Arms and the distances give way to everything else. Each has a few places to go, and may have none. */
function placeSigns(signs: Signs, { view, daysThatFit, screen, measure, taken }: Room): Scene['signs'] {
  const placed: Scene['signs'] = [];
  const place = (kind: 'arm' | 'distance', words: string, spots: Spot[]) => {
    const { width, height } = measure.sign(words);
    for (const { x, y } of spots) {
      const box = { left: x - width / 2 - 4, right: x + width / 2 + 4, top: y - height / 2 - 2, bottom: y + height / 2 + 2 };
      if (!isInside(box, screen) || taken.some((other) => overlap(box, other))) continue;
      taken.push(box);
      placed.push({ kind, words, x, y });
      return;
    }
  };

  // From the edge inwards, because on a narrow screen the edge is outside, and beyond it if it is full.
  const inwards = Array.from({ length: 24 }, (_, step) => edge * (1.06 - step * 0.03));
  const alongArm = [...inwards, ...Array.from({ length: 24 }, (_, step) => edge * (1.1 + step * 0.03))];
  for (const arm of arms) place('arm', signs.arms[arm], alongArm.map((radius) => lookAt(spotOn(arm, radius), view)));

  for (const { days, words } of signs.distances) {
    const radius = radiusOf(days, daysThatFit);
    if (radius < nearest + 45 || radius > edge) continue;
    place('distance', words, aroundTheHole.map((degrees) => onCircle(radius, (degrees * Math.PI) / 180, view)));
  }
  return placed;
}

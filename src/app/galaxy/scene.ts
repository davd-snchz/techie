import { arms, edge, hole, nearest, radiusOf, spotOn, type Arm, type Spot } from '@/rules/galaxy';
import { isInside, overlap, placeNames, widened, type Box, type Side } from '@/rules/galaxy-names';
import { alongTheArm, starsOf, type Along } from '@/rules/galaxy-thread';
import type { DateName } from '@/rules/next-date';
import { lookAt, starScale, unitOf, type Seen, type View } from './camera';
import { datesIn, type Focused, type Star, type StarDate } from './star';

/** The words of the Galaxy that are not of any Star. */
export type Signs = { arms: Record<Arm, string>; distances: { days: number; words: string }[] };

/**
 * A Star that is somewhere on its Arm: that of the Next Date of an Opportunity or, if it is selected, of another one.
 * `reach` is how far its points go, before the screen makes it larger or smaller, and `pulled` how far it is from its
 * place, in pixels, if it has been pulled or pushed.
 */
export type Floating = { star: Star; date: StarDate; radius: number; reach: number; pulled?: Spot | null };

/** A Star on its way into the Black Hole, stretched towards the centre. */
export type Falling = { arm: Arm; date: Pick<StarDate, 'name' | 'daysLeft' | 'urgent'>; radius: number; reach: number; long: number; wide: number };

type Size = { width: number; height: number };

/** What the words take, which only a canvas knows. */
export type Measure = { name: (star: Star) => Size; sign: (words: string) => Size; title: (words: string) => Size; snippet: (star: Star, date: StarDate) => Size };

/** `home` is its place, where it is unless it is pulled. `quiet` is for all but the one that is selected and the one under the pointer. */
export type StarSeen = { star: Star; date: StarDate; x: number; y: number; home: Spot; reach: number; quiet: boolean; isChosen: boolean };

/** One Star among those of all the Opportunities. */
export type StarKey = { id: string; date: DateName };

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
  /** What ties those that are pulled to their places. `far` is how far it is stretched, in pixels. */
  ties: { from: Spot; to: Spot; far: number; urgent: boolean; quiet: boolean }[];
  /** `clear` is for the one that is always written, which may be over a Star. */
  names: { star: Star; side: Side; box: Box; clear: boolean; quiet: boolean }[];
  /** Beside the Star that is selected, if it is applied to. */
  check: Spot | null;
  /** The Star under the pointer. */
  pointed: StarSeen | null;
  /** Whether the pointer is over the Black Hole. */
  overHole: boolean;
  /** What has the ring of the focus around it, and how far it reaches. */
  focused: (Spot & { reach: number }) | null;
  /** What the Star under the pointer says or, without any, the one that is focused. The Next Date of the one that is selected has a whole panel, and says nothing here. */
  snippet: { star: Star; date: StarDate; side: Side; box: Box } | null;
  falling: (Spot & Pick<Falling, 'date' | 'reach' | 'long' | 'wide'>)[];
  /** What the Black Hole says while it is under the pointer, or is focused. */
  passed: { words: string; side: Side; box: Box } | null;
  signs: Sign[];
};

/** `at` is where along its curve it is written: how far from the centre on an Arm, and the degrees around it for a distance. */
type Sign = { kind: 'arm' | 'distance'; words: string; at: number; x: number; y: number };

/** Further than this along its Arm, nothing is drawn. It is out of most screens. */
const reachOfArms = 893;
const namesWritten = 8;
const margin = 8;
/** How far from a Star a mouse still points at it, and a finger touches it. */
export const near = { mouse: 24, touch: 30 };
/** How far the check goes from its middle. */
export const checkReach = 9;
/** Nearer its place than this, in pixels, nobody sees that a Star is not in it. The one in the hand is seen at once. */
const unnoticed = 5;
/** How much more room the words need to appear somewhere while the Galaxy turns, in pixels. */
const spareWhileItTurns = 12;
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
  /** What has the keyboard. It speaks when the mouse is over nothing. */
  focused: Focused | null;
  /** How far the ring of the focus goes from what it is around, in pixels. */
  ring: number;
  /** The Star that the mouse holds. It speaks, wherever the mouse is. */
  held: StarKey | null;
  /** Whether the curves of the Arms are drawn. */
  lines: boolean;
  /** Whether the Galaxy turns, so that all of it moves. */
  turns: boolean;
  signs: Signs | null;
  measure: Measure;
  /** What covers the Galaxy, such as its buttons, from the middle of the screen. */
  covered: readonly Box[];
  /** The last scene. The words stay where they were, if they can. */
  before: Scene | null;
};

/** Works out what is seen. It draws nothing, and remembers nothing. */
export function compose({ view, daysThatFit, floating, selected, falling, passed, pointer, focused, ring, held, lines, turns, signs, measure, covered, before }: Given): Scene {
  const unit = unitOf(view);
  const spare = turns ? spareWhileItTurns : 0;
  const screen = screenOf(view);
  const holeReach = hole * unit;
  /** Words leave room for the ring too. It reaches as far on the corners, where words come closer than on the sides. */
  const gapBeside = (one: Pick<Floating, 'star' | 'date' | 'reach'>) => (isFocused(one, focused) ? Math.max(gapOf(one.reach), (one.reach + ring) * Math.SQRT2) : gapOf(one.reach));
  const closed = [around({ x: 0, y: 0 }, holeReach), ...covered.map((box) => withMargin(fromCentre(box, view)))];

  const isSelected = ({ star }: { star: Star }) => star.id === selected?.id;
  const place = (one: Floating) => {
    const { x, y, scale, reach } = homeOf(one, view);
    const pulled = one.pulled ?? { x: 0, y: 0 };
    return {
      ...one,
      ...{ x: x + pulled.x, y: y + pulled.y, home: { x, y }, pulled, scale, reach },
      quiet: !!selected && !isSelected(one),
      isChosen: isSelected(one),
      isThere: isWithinTheArms(one),
    };
  };
  const seen = floating.map(place);
  const there = [...seen, ...(selected?.others.map(place) ?? [])]
    .filter(({ isThere }) => isThere)
    .toSorted((one, other) => one.scale - other.scale);
  const isHeld = ({ star, date }: { star: Star; date: StarDate }) => star.id === held?.id && date.name === held.date;
  const inHand = there.find(isHeld);
  const inHole = !inHand && !!pointer && isInHole({ hole: holeReach, stars: there }, pointer);
  const pointed = inHand ?? (pointer && !inHole ? pointedAt(there, pointer) : null);
  const starFocused = there.find((one) => isFocused(one, focused)) ?? null;
  const looked = pointed ?? (inHole ? null : starFocused);
  for (const one of [looked, starFocused]) if (one) one.quiet = false;
  const speaks = looked && !(looked.isChosen && isNext(looked)) ? looked : null;

  const chosen = seen.find(isSelected);
  const check = chosen?.isThere && chosen.star.status === 'applied' ? besideStar(chosen) : null;
  // The words are placed as if no Star was pulled, so that they do not jump out of its way. A little less than the points, which are thin.
  const starBoxes = [
    ...there.map((star) => around(star.home, star.reach * 0.7)),
    ...(chosen && check ? [around(besideStar({ ...chosen, ...chosen.home }), checkReach)] : []),
  ];

  const along = chosen ? joined(chosen.star, [chosen, ...selected!.others], view, { daysThatFit, holeReach }) : [];
  const isOnScreen = ({ home, isThere }: (typeof seen)[number]) => isThere && isInside(around(home, 0), withMargin(screen));
  // The first one is written even if its Star is not on the screen, and the one that is selected chooses its place next.
  const named = seen
    .filter((star, index) => index === 0 || isOnScreen(star))
    .toSorted((one, other) => Number(other === seen[0]) - Number(one === seen[0]) || Number(other === chosen) - Number(one === chosen))
    .slice(0, namesWritten);
  // The panel already has the name of the one that is selected, so it is not written where there is no room.
  const isInTheWay = (star: { isChosen: boolean }, box: Box) => star.isChosen && closed.some((other) => overlap(box, other));
  // Not even the one that is always written goes over what is focused.
  const ringed = starFocused ? [around(starFocused.home, starFocused.reach + ring)] : [];
  const sides = new Map(before?.names.map(({ star, side }) => [star.id, side]));
  const placedNames = placeNames(
    named.map((one) => ({ ...one.home, gap: gapBeside(one), ...measure.name(one.star) })),
    { screen, stars: starBoxes, lines: along.flatMap(({ line }) => boxesOf(line)), closed: [...closed, ...ringed], before: named.map(({ star }) => sides.get(star.id)), spare, first: turns ? before?.names.find(({ clear }) => clear)?.box : undefined },
  ).flatMap((placed, index) => {
    const { star, quiet, pulled, isChosen } = named[index]!;
    return placed && !isInTheWay({ isChosen }, placed.box) ? [{ star, ...placed, pulled, clear: index === 0, quiet }] : [];
  });
  const names = placedNames.map(({ pulled, ...name }) => ({ ...name, box: movedBy(name.box, pulled) }));

  const holeSnippet = inHole || (focused === 'hole' && !pointed) ? passedSnippet(passed, { screen, closed, measure, before, holeReach, taken: [...starBoxes, ...names.map(({ box }) => box)] }) : null;

  return {
    arms: lines ? arms.map((arm) => curve(arm, view)) : [],
    hole: holeReach,
    ring: { behind: halfRing(Math.PI, view), before: halfRing(0, view) },
    along,
    // The one in the hand goes over the others.
    stars: there.toSorted((one, other) => Number(isHeld(one)) - Number(isHeld(other))),
    ties: there.flatMap((one) => {
      const far = Math.hypot(one.pulled.x, one.pulled.y);
      return far > (isHeld(one) ? 0 : unnoticed) ? [{ from: one.home, to: { x: one.x, y: one.y }, far, urgent: one.date.urgent, quiet: one.quiet }] : [];
    }),
    // The snippet says the same, and more.
    names: names.filter(({ star }) => !(speaks && isNext(speaks) && star.id === speaks.star.id)),
    check,
    pointed,
    overHole: inHole,
    focused: focused === 'hole' ? { x: 0, y: 0, reach: holeReach } : starFocused,
    snippet: speaks && snippetOf(speaks, gapBeside(speaks), { screen, closed, measure, before }),
    falling: falling.map(({ arm, radius, reach, ...one }) => {
      const spot = lookAt(spotOn(arm, radius), view);
      return { ...one, ...spot, reach: reach * starScale(view) * spot.scale };
    }),
    passed: holeSnippet,
    signs: signs ? placeSigns(signs, { view, daysThatFit, screen, measure, taken: [...closed, ...starBoxes, ...placedNames.map(({ box }) => box), ...(holeSnippet ? [holeSnippet.box] : [])], spare, before }) : [],
  };
}

/** Where the place of a Star is seen, how much larger for being near, and how far its points go there. */
export function homeOf({ star, radius, reach }: Pick<Floating, 'star' | 'radius' | 'reach'>, view: View): Seen & { reach: number } {
  const spot = lookAt(spotOn(star.arm, Math.min(radius, reachOfArms)), view);
  return { ...spot, reach: reach * starScale(view) * spot.scale };
}

/** Further than this there is nothing. */
export const isWithinTheArms = ({ radius }: Pick<Floating, 'radius'>): boolean => radius <= reachOfArms;

/** It is the Star of its Next Date that has the focus, also when the others appear. */
const isFocused = ({ star, date }: { star: Star; date: StarDate }, focused: Focused | null) =>
  focused !== null && focused !== 'hole' && star.id === focused.id && isNext({ star, date });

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

/** The Star that a mouse points at. One that is still coming back to its place goes by, and nobody means it. */
export const pointedAt = (stars: readonly StarSeen[], pointer: Spot): StarSeen | null =>
  starAt(stars.filter(({ x, y, home }) => Math.hypot(x - home.x, y - home.y) <= unnoticed), pointer, near.mouse);

/** Whether a place is in the Black Hole. A Star that is over it goes first, but only where it is drawn. */
export const isInHole = ({ hole, stars }: { hole: number; stars: readonly (Spot & { reach: number })[] }, { x, y }: Spot): boolean =>
  Math.hypot(x, y) < hole && !stars.some((star) => Math.hypot(star.x - x, star.y - y) < star.reach * 0.7);

type Free = { screen: Box; closed: Box[]; measure: Measure; before: Scene | null };

/** It may be over anything but the Black Hole and the buttons. */
function snippetOf({ star, date, x, y, home }: StarSeen, gap: number, { screen, closed, measure, before }: Free): Scene['snippet'] {
  const last = before?.snippet;
  const side = last?.star.id === star.id && last.date.name === date.name ? last.side : undefined;
  // The thread of the one that is pulled is seen too.
  const pieces = 8;
  const thread = Array.from({ length: pieces + 1 }, (_, piece) => ({ x: home.x + ((x - home.x) * piece) / pieces, y: home.y + ((y - home.y) * piece) / pieces }));
  const [placed] = placeNames([{ x, y, gap, ...measure.snippet(star, date) }], { screen, stars: [], lines: boxesOf(thread), closed, before: [side] });
  return placed ? { star, date, ...placed } : null;
}

type AroundTheHole = Free & { holeReach: number; taken: Box[] };

/** Beside the Black Hole, and over no name if it can be, because it could seem to be about that one. */
function passedSnippet(words: string, { screen, closed, measure, before, holeReach, taken }: AroundTheHole): Scene['passed'] {
  const [placed] = placeNames([{ x: 0, y: 0, gap: holeReach + margin, ...measure.title(words) }], { screen, stars: taken, closed, before: [before?.passed?.side] });
  return placed ? { words, ...placed } : null;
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

type Sight = Pick<Given, 'view' | 'daysThatFit' | 'covered'>;

/** Whether every date of an Opportunity is on the screen, with nothing over it. */
export function areSeen(stars: readonly Floating[], sight: Sight): boolean {
  const { star } = stars[0]!;
  const radius = radiusIn(stars, sight.daysThatFit);
  return datesIn(star).every(({ name }) => isSeen({ star, radius: radius(name), reach: stars.find(({ date }) => date.name === name)?.reach ?? 0 }, sight));
}

/** Whether a Star is on the screen, with nothing over it. */
export function isSeen(one: Pick<Floating, 'star' | 'radius' | 'reach'>, { view, covered }: Pick<Sight, 'view' | 'covered'>): boolean {
  if (!isWithinTheArms(one)) return false;
  const spot = homeOf(one, view);
  const box = around(spot, spot.reach);
  return isInside(box, screenOf(view)) && !covered.some((other) => overlap(box, fromCentre(other, view)));
}

/** What is seen of the disc, without what is next to the edge of the screen. */
const screenOf = (view: View): Box => {
  const [x, y] = [view.width / 2 - margin, view.height / 2 - margin];
  return fromCentre({ left: -x, top: -y, right: x, bottom: y }, view);
};

/** The same box from the centre of the Galaxy, which may not be in the middle of the screen. */
const fromCentre = ({ left, top, right, bottom }: Box, { moved: { x, y } }: View): Box => ({ left: left - x, top: top - y, right: right - x, bottom: bottom - y });

const withMargin = (box: Box): Box => widened(box, margin);

const movedBy = ({ left, top, right, bottom }: Box, { x, y }: Spot): Box => ({ left: left + x, top: top + y, right: right + x, bottom: bottom + y });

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

type Room = { view: View; daysThatFit: number; screen: Box; measure: Measure; taken: Box[]; spare: number; before: Scene | null };

/** Along its curve: where it would rather be, in order, how much is one step, how many it takes to give way, and where it ends. */
type Curve = { first: number[]; step: number; steps: number; isOn: (at: number) => boolean; spot: (at: number) => Spot };

/**
 * The names of the Arms and the distances give way to everything else. Each has a few places to go, and may have none.
 * One that is already written gives way little by little along its curve.
 */
function placeSigns(signs: Signs, { view, daysThatFit, screen, measure, taken, spare, before }: Room): Scene['signs'] {
  const placed: Scene['signs'] = [];
  const place = (kind: Sign['kind'], words: string, { first, step, steps, isOn, spot }: Curve) => {
    const { width, height } = measure.sign(words);
    const tryAt = (at: number, spare: number): boolean => {
      const { x, y } = spot(at);
      const box = { left: x - width / 2 - 4, right: x + width / 2 + 4, top: y - height / 2 - 2, bottom: y + height / 2 + 2 };
      const needed = widened(box, spare);
      if (!isInside(needed, screen) || taken.some((other) => overlap(needed, other))) return false;
      taken.push(box);
      placed.push({ kind, words, at, x, y });
      return true;
    };
    const last = before?.signs.find((sign) => sign.kind === kind && sign.words === words)?.at;
    if (last !== undefined) {
      for (let away = 0; away <= steps; away++) for (const at of [last - away * step, last + away * step]) if (isOn(at) && tryAt(at, 0)) return;
    }
    first.some((at) => tryAt(at, spare));
  };

  // From the edge inwards, because on a narrow screen the edge is outside, and beyond it if it is full.
  const inwards = Array.from({ length: 24 }, (_, step) => edge * (1.06 - step * 0.03));
  const alongArm = [...inwards, ...Array.from({ length: 24 }, (_, step) => edge * (1.1 + step * 0.03))];
  const [closest, furthest] = [Math.min(...alongArm), Math.max(...alongArm)];
  for (const arm of arms) {
    place('arm', signs.arms[arm], {
      first: alongArm,
      step: 2,
      steps: 40,
      isOn: (radius) => radius >= closest && radius <= furthest,
      spot: (radius) => lookAt(spotOn(arm, radius), view),
    });
  }

  for (const { days, words } of signs.distances) {
    const radius = radiusOf(days, daysThatFit);
    if (radius < nearest + 45 || radius > edge) continue;
    place('distance', words, { first: aroundTheHole, step: 0.5, steps: 60, isOn: () => true, spot: (degrees) => onCircle(radius, (degrees * Math.PI) / 180, view) });
  }
  return placed;
}

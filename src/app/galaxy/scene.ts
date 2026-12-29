import { arms, edge, hole, nearest, radiusOf, spotOn, type Arm, type Spot } from '@/rules/galaxy';
import { isInside, overlap, placeNames, type Box, type Side } from '@/rules/galaxy-names';
import { lookAt, starScale, unitOf, type Seen, type View } from './camera';
import type { Star } from './star';

/** The words of the Galaxy that are not of any Star. */
export type Signs = { arms: Record<Arm, string>; distances: { days: number; words: string }[] };

/** A Star that is somewhere on its Arm. `reach` is how far its points go, before the screen makes it larger or smaller. */
export type Floating = { star: Star; radius: number; reach: number };

/** What the words take, which only a canvas knows. */
export type Measure = { name: (star: Star) => { width: number; height: number }; sign: (words: string) => { width: number; height: number } };

/** All that is seen at one moment, in pixels from the centre of the Galaxy. It is what `paint` draws. */
export type Scene = {
  arms: Spot[][];
  hole: number;
  /** The two halves of the thin ring: behind the Black Hole and in front of it. */
  ring: { behind: Spot[]; before: Spot[] };
  /** The furthest from the eye first. */
  stars: { star: Star; x: number; y: number; reach: number }[];
  names: { star: Star; side: Side; box: Box }[];
  signs: { kind: 'arm' | 'distance'; words: string; x: number; y: number }[];
};

/** Further than this along its Arm, nothing is drawn. It is out of most screens. */
const reachOfArms = 893;
const namesWritten = 8;
const margin = 8;

type Given = {
  view: View;
  daysThatFit: number;
  /** In the order of who speaks first. */
  floating: readonly Floating[];
  signs: Signs | null;
  measure: Measure;
  /** What covers the Galaxy, such as its buttons. */
  covered: readonly Box[];
  /** The side that each name had the last time. */
  sides: ReadonlyMap<string, Side>;
};

/** Works out what is seen. It draws nothing, and remembers nothing. */
export function compose({ view, daysThatFit, floating, signs, measure, covered, sides }: Given): Scene {
  const unit = unitOf(view);
  const scale = starScale(view);
  const screen = {
    left: margin - view.width / 2,
    top: margin - view.height / 2,
    right: view.width / 2 - margin,
    bottom: view.height / 2 - margin,
  };
  const holeReach = hole * unit;
  const closed = [around({ x: 0, y: 0 }, holeReach), ...covered.map(withMargin)];

  const seen = floating.map(({ star, radius, reach }) => {
    const spot = lookAt(spotOn(star.arm, Math.min(radius, reachOfArms)), view);
    return { star, ...spot, reach: reach * scale * spot.scale, isThere: radius <= reachOfArms };
  });
  const isOnScreen = ({ x, y, isThere }: (typeof seen)[number]) => isThere && Math.abs(x) < view.width / 2 && Math.abs(y) < view.height / 2;
  const stars = seen.filter(({ isThere }) => isThere);
  // A little less than the points, which are thin.
  const starBoxes = stars.map((star) => around(star, star.reach * 0.7));

  // The first one is written even if its Star is not on the screen.
  const named = seen.filter((star, index) => index === 0 || isOnScreen(star)).slice(0, namesWritten);
  const names = placeNames(
    named.map(({ star, x, y, reach }) => ({ x, y, gap: reach * 0.8 + 6, ...measure.name(star) })),
    { screen, stars: starBoxes, closed, before: named.map(({ star }) => sides.get(star.id)) },
  ).flatMap((placed, index) => (placed ? [{ star: named[index]!.star, ...placed }] : []));

  return {
    arms: arms.map((arm) => curve(arm, view)),
    hole: holeReach,
    ring: { behind: halfRing(Math.PI, view), before: halfRing(0, view) },
    stars: stars.toSorted((one, other) => one.scale - other.scale),
    names,
    signs: signs ? placeSigns(signs, { view, daysThatFit, screen, measure, taken: [...closed, ...starBoxes, ...names.map(({ box }) => box)] }) : [],
  };
}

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
